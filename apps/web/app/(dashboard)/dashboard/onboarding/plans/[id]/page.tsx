import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, User as UserIcon } from "lucide-react";
import { eq, sql, desc } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { PlanDetail } from "@/components/onboarding/plan-detail";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const [p] = await db
    .select({
      first: schema.employees.firstName,
      last: schema.employees.lastName,
    })
    .from(schema.onboardingPlans)
    .leftJoin(
      schema.employees,
      eq(schema.employees.id, schema.onboardingPlans.employeeId),
    )
    .where(eq(schema.onboardingPlans.id, id));
  if (!p?.first) return { title: "Plan not found" };
  return { title: `${p.first} ${p.last} — onboarding` };
}

function initials(first: string | null, last: string | null) {
  return `${(first ?? "")[0] ?? ""}${(last ?? "")[0] ?? ""}`.toUpperCase();
}

export default async function PlanDetailPage({ params }: PageProps) {
  const { id } = await params;

  const [plan] = await db
    .select({
      id: schema.onboardingPlans.id,
      employeeId: schema.onboardingPlans.employeeId,
      employeeFirstName: schema.employees.firstName,
      employeeLastName: schema.employees.lastName,
      employeeEmail: schema.employees.email,
      employeeNumber: schema.employees.employeeNumber,
      employeeTitle: schema.employees.title,
      employeeAvatar: schema.employees.avatarUrl,
      templateId: schema.onboardingPlans.templateId,
      templateName: schema.onboardingTemplates.name,
      status: schema.onboardingPlans.status,
      startDate: schema.onboardingPlans.startDate,
      targetCompletionDate: schema.onboardingPlans.targetCompletionDate,
      completedAt: schema.onboardingPlans.completedAt,
      notes: schema.onboardingPlans.notes,
    })
    .from(schema.onboardingPlans)
    .leftJoin(
      schema.employees,
      eq(schema.employees.id, schema.onboardingPlans.employeeId),
    )
    .leftJoin(
      schema.onboardingTemplates,
      eq(schema.onboardingTemplates.id, schema.onboardingPlans.templateId),
    )
    .where(eq(schema.onboardingPlans.id, id));
  if (!plan) notFound();

  const tasks = await db
    .select({
      id: schema.onboardingPlanTasks.id,
      title: schema.onboardingPlanTasks.title,
      description: schema.onboardingPlanTasks.description,
      category: schema.onboardingPlanTasks.category,
      ownerRole: schema.onboardingPlanTasks.ownerRole,
      dueDate: schema.onboardingPlanTasks.dueDate,
      status: schema.onboardingPlanTasks.status,
      completedAt: schema.onboardingPlanTasks.completedAt,
      completedBy: schema.onboardingPlanTasks.completedBy,
      note: schema.onboardingPlanTasks.note,
      orderIndex: schema.onboardingPlanTasks.orderIndex,
      trainingEnrollmentId: schema.onboardingPlanTasks.trainingEnrollmentId,
      trainingTitle: schema.trainings.title,
      trainingStartAt: schema.trainings.startAt,
    })
    .from(schema.onboardingPlanTasks)
    .leftJoin(
      schema.trainingEnrollments,
      eq(
        schema.trainingEnrollments.id,
        schema.onboardingPlanTasks.trainingEnrollmentId,
      ),
    )
    .leftJoin(
      schema.trainings,
      eq(schema.trainings.id, schema.trainingEnrollments.trainingId),
    )
    .where(eq(schema.onboardingPlanTasks.planId, id))
    .orderBy(schema.onboardingPlanTasks.orderIndex);

  const [summaryRow] = await db
    .select({
      total: sql<number>`COUNT(*)`,
      completed: sql<number>`SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END)`,
      skipped: sql<number>`SUM(CASE WHEN status = 'skipped' THEN 1 ELSE 0 END)`,
    })
    .from(schema.onboardingPlanTasks)
    .where(eq(schema.onboardingPlanTasks.planId, id));

  const activity = await db
    .select()
    .from(schema.auditLogs)
    .where(eq(schema.auditLogs.entityId, id))
    .orderBy(desc(schema.auditLogs.createdAt))
    .limit(20);

  const fullName = `${plan.employeeFirstName ?? ""} ${plan.employeeLastName ?? ""}`.trim();

  return (
    <div className="enter-up space-y-4">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/dashboard/onboarding/plans">
            <ArrowLeft aria-hidden="true" className="size-4" />
            Back to plans
          </Link>
        </Button>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <Avatar className="size-12">
              {plan.employeeAvatar ? (
                <AvatarImage src={plan.employeeAvatar} alt={fullName} />
              ) : null}
              <AvatarFallback>
                {initials(plan.employeeFirstName, plan.employeeLastName) || (
                  <UserIcon className="size-4" />
                )}
              </AvatarFallback>
            </Avatar>
            <div>
              <h1 className="text-xl font-semibold tracking-tight">{fullName}</h1>
              <p className="text-sm text-muted-foreground">
                {plan.templateName ?? "Default tasks"} · {plan.employeeTitle}
              </p>
              <p className="text-xs text-muted-foreground">
                {plan.employeeEmail} · {plan.employeeNumber}
              </p>
            </div>
          </div>
          <Button asChild variant="outline">
            <Link href={`/dashboard/people/${plan.employeeId}`}>
              Open employee
            </Link>
          </Button>
        </CardContent>
      </Card>

      <PlanDetail
        plan={{
          ...plan,
          tasks,
          summary: summaryRow ?? { total: 0, completed: 0, skipped: 0 },
        }}
      />

      <Card>
        <CardHeader>
          <CardTitle>Activity</CardTitle>
        </CardHeader>
        <CardContent>
          {activity.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No plan-level activity recorded yet.
            </p>
          ) : (
            <ul className="space-y-1 text-sm">
              {activity.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-2">
                  <span>
                    {a.action} by {a.actorName}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {a.createdAt instanceof Date
                      ? a.createdAt.toISOString()
                      : String(a.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
