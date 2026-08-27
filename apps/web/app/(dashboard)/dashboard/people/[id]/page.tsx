import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Mail, Phone, MapPin, Hash, Briefcase } from "lucide-react";
import { db, schema } from "@/lib/db";
import { eq, sql } from "drizzle-orm";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmployeeDetailTabs } from "@/components/hris/employee-detail-tabs";
import { desc, and, gte } from "drizzle-orm";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const [e] = await db
    .select({ firstName: schema.employees.firstName, lastName: schema.employees.lastName })
    .from(schema.employees)
    .where(eq(schema.employees.id, id));
  if (!e) return { title: "Employee not found" };
  return { title: `${e.firstName} ${e.lastName}`, description: "Employee profile" };
}

function initials(first: string, last: string) {
  return `${first[0] ?? ""}${last[0] ?? ""}`.toUpperCase();
}

const statusVariant: Record<string, "success" | "warning" | "secondary" | "destructive"> = {
  active: "success",
  onboarding: "secondary",
  on_leave: "warning",
  suspended: "secondary",
  terminated: "destructive",
};

export default async function EmployeeProfilePage({ params }: PageProps) {
  const { id } = await params;
  const [employee] = await db
    .select({
      id: schema.employees.id,
      firstName: schema.employees.firstName,
      lastName: schema.employees.lastName,
      email: schema.employees.email,
      phone: schema.employees.phone,
      avatarUrl: schema.employees.avatarUrl,
      employeeNumber: schema.employees.employeeNumber,
      title: schema.employees.title,
      status: schema.employees.status,
      employmentType: schema.employees.employmentType,
      hireDate: schema.employees.hireDate,
      terminationDate: schema.employees.terminationDate,
      salary: schema.employees.salary,
      location: schema.employees.location,
      departmentId: schema.employees.departmentId,
      departmentName: schema.departments.name,
      roleId: schema.employees.roleId,
      roleName: schema.roles.name,
      roleLevel: schema.roles.level,
      managerId: schema.employees.managerId,
      managerName: sql<string | null>`(SELECT e2.first_name || ' ' || e2.last_name FROM employees e2 WHERE e2.id = ${schema.employees.managerId})`,
    })
    .from(schema.employees)
    .leftJoin(schema.departments, eq(schema.departments.id, schema.employees.departmentId))
    .leftJoin(schema.roles, eq(schema.roles.id, schema.employees.roleId))
    .where(eq(schema.employees.id, id));

  if (!employee) notFound();

  const fullName = `${employee.firstName} ${employee.lastName}`;

  const fourteenDaysAgo = new Date();
  fourteenDaysAgo.setHours(0, 0, 0, 0);
  fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 13);

  const [employeePermits, employeeLeaves, employeeAttendance, employeeBalance, onboardingPlan] =
    await Promise.all([
      db
        .select()
        .from(schema.permitRequests)
        .where(eq(schema.permitRequests.employeeId, id))
        .orderBy(desc(schema.permitRequests.createdAt))
        .limit(20),
      db
        .select()
        .from(schema.leaveRequests)
        .where(eq(schema.leaveRequests.employeeId, id))
        .orderBy(desc(schema.leaveRequests.createdAt))
        .limit(20),
      db
        .select()
        .from(schema.attendanceLogs)
        .where(
          and(
            eq(schema.attendanceLogs.employeeId, id),
            gte(schema.attendanceLogs.workDate, fourteenDaysAgo),
          ),
        )
        .orderBy(desc(schema.attendanceLogs.workDate)),
      db
        .select()
        .from(schema.leaveBalances)
        .where(
          and(
            eq(schema.leaveBalances.employeeId, id),
            eq(schema.leaveBalances.year, new Date().getFullYear()),
          ),
        ),
      db
        .select({
          id: schema.onboardingPlans.id,
          status: schema.onboardingPlans.status,
          templateName: schema.onboardingTemplates.name,
          totalTasks: sql<number>`(SELECT COUNT(*) FROM onboarding_plan_tasks t WHERE t.plan_id = ${schema.onboardingPlans.id})`,
          completedTasks: sql<number>`(SELECT COUNT(*) FROM onboarding_plan_tasks t WHERE t.plan_id = ${schema.onboardingPlans.id} AND t.status = 'completed')`,
        })
        .from(schema.onboardingPlans)
        .leftJoin(
          schema.onboardingTemplates,
          eq(schema.onboardingTemplates.id, schema.onboardingPlans.templateId),
        )
        .where(eq(schema.onboardingPlans.employeeId, id))
        .limit(1),
    ]);

  return (
    <div className="enter-up space-y-4">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/dashboard/people">
            <ArrowLeft aria-hidden="true" className="size-4" />
            Back to People
          </Link>
        </Button>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <Avatar className="size-16">
              {employee.avatarUrl && <AvatarImage src={employee.avatarUrl} alt={fullName} />}
              <AvatarFallback className="text-base">
                {initials(employee.firstName, employee.lastName)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-semibold tracking-tight">{fullName}</h1>
                <Badge
                  variant={statusVariant[employee.status] ?? "secondary"}
                  className="capitalize"
                >
                  {employee.status.replace("_", " ")}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">{employee.title}</p>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <Mail aria-hidden="true" className="size-3" />
                  {employee.email}
                </span>
                {employee.phone && (
                  <span className="inline-flex items-center gap-1">
                    <Phone aria-hidden="true" className="size-3" />
                    {employee.phone}
                  </span>
                )}
                {employee.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin aria-hidden="true" className="size-3" />
                    {employee.location}
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <Hash aria-hidden="true" className="size-3" />
                  {employee.employeeNumber}
                </span>
                {employee.departmentName && (
                  <span className="inline-flex items-center gap-1">
                    <Briefcase aria-hidden="true" className="size-3" />
                    {employee.departmentName}
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="flex gap-2 sm:flex-col sm:items-end">
            <Button variant="outline" asChild>
              <Link href={`/dashboard/people/${employee.id}/edit`}>Edit</Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {onboardingPlan[0] && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Onboarding</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <div>
              <p className="font-medium">
                {onboardingPlan[0].templateName ?? "Default tasks"}
              </p>
              <p className="text-xs text-muted-foreground">
                {onboardingPlan[0].completedTasks}/{onboardingPlan[0].totalTasks} tasks complete · status: {onboardingPlan[0].status.replace("_", " ")}
              </p>
            </div>
            <Button asChild size="sm" variant="outline">
              <Link href={`/dashboard/onboarding/plans/${onboardingPlan[0].id}`}>
                Open plan
              </Link>
            </Button>
          </CardContent>
        </Card>
      )}

      <EmployeeDetailTabs
        employee={employee}
        permits={employeePermits.map((p) => ({
          id: p.id,
          type: p.type,
          permitDate: p.permitDate,
          status: p.status,
          reason: p.reason,
        }))}
        leaves={employeeLeaves.map((l) => ({
          id: l.id,
          leaveType: l.leaveType,
          startDate: l.startDate,
          endDate: l.endDate,
          days: l.days,
          status: l.status,
        }))}
        attendance={employeeAttendance.map((a) => ({
          id: a.id,
          workDate: a.workDate,
          clockIn: a.clockIn,
          clockOut: a.clockOut,
          workedMinutes: a.workedMinutes,
        }))}
        balances={employeeBalance}
      />
    </div>
  );
}
