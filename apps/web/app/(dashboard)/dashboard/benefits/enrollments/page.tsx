import type { Metadata } from "next";
import { Plus, Users, HeartPulse, Activity } from "lucide-react";
import { db, schema } from "@/lib/db";
import { desc, sql, eq } from "drizzle-orm";
import { DataTable } from "@/components/data-table/data-table";
import { StatCard } from "@/components/dashboard/stat-card";
import { Button } from "@/components/ui/button";
import {
  benefitEnrollmentColumns,
  type BenefitEnrollmentRow,
} from "@/components/data-table/columns/benefit-enrollments-columns";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Benefit enrollments",
  description: "Employee benefit enrollments, dependents, and coverage dates.",
};

export default async function EnrollmentsPage() {
  const rows = await db
    .select({
      id: schema.benefitEnrollments.id,
      employeeId: schema.benefitEnrollments.employeeId,
      planId: schema.benefitEnrollments.planId,
      tierId: schema.benefitEnrollments.tierId,
      status: schema.benefitEnrollments.status,
      effectiveDate: schema.benefitEnrollments.effectiveDate,
      endDate: schema.benefitEnrollments.endDate,
      monthlyPremium: schema.benefitEnrollments.monthlyPremium,
      currency: schema.benefitEnrollments.currency,
      notes: schema.benefitEnrollments.notes,
      decidedAt: schema.benefitEnrollments.decidedAt,
      decisionNote: schema.benefitEnrollments.decisionNote,
      createdAt: schema.benefitEnrollments.createdAt,
      updatedAt: schema.benefitEnrollments.updatedAt,
      employeeFirstName: schema.employees.firstName,
      employeeLastName: schema.employees.lastName,
      employeeEmail: schema.employees.email,
      planName: schema.benefitPlans.name,
      planCode: schema.benefitPlans.code,
      planCategory: schema.benefitPlans.category,
      tierName: schema.benefitPlanTiers.name,
      dependentCount: sql<number>`(SELECT COUNT(*) FROM ${schema.benefitDependents} WHERE ${schema.benefitDependents.enrollmentId} = ${schema.benefitEnrollments.id})`,
      claimCount: sql<number>`(SELECT COUNT(*) FROM ${schema.benefitClaims} WHERE ${schema.benefitClaims.enrollmentId} = ${schema.benefitEnrollments.id})`,
    })
    .from(schema.benefitEnrollments)
    .leftJoin(
      schema.employees,
      eq(schema.employees.id, schema.benefitEnrollments.employeeId),
    )
    .leftJoin(
      schema.benefitPlans,
      eq(schema.benefitPlans.id, schema.benefitEnrollments.planId),
    )
    .leftJoin(
      schema.benefitPlanTiers,
      eq(schema.benefitPlanTiers.id, schema.benefitEnrollments.tierId),
    )
    .orderBy(desc(schema.benefitEnrollments.createdAt));

  const [totals] = await db
    .select({
      total: sql<number>`COUNT(*)`,
      active: sql<number>`SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END)`,
      dependents: sql<number>`(SELECT COUNT(*) FROM benefit_dependents)`,
    })
    .from(schema.benefitEnrollments);

  const data: BenefitEnrollmentRow[] = rows.map((r) => ({ ...r }));

  return (
    <div className="enter-up space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1
            tabIndex={-1}
            className="text-2xl font-semibold tracking-tight focus:outline-none"
          >
            Benefit enrollments
          </h1>
          <p className="text-sm text-muted-foreground">
            Employees currently enrolled in a benefit plan.
          </p>
        </div>
        <Button asChild>
          <a href="/dashboard/benefits/enrollments/new">
            <Plus aria-hidden="true" className="size-4" />
            Enroll employee
          </a>
        </Button>
      </div>

      <div className="stagger grid gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          title="Enrollments"
          value={String(totals?.total ?? 0)}
          description="All time, all statuses"
          icon={Users}
        />
        <StatCard
          title="Active"
          value={String(totals?.active ?? 0)}
          description="Currently providing coverage"
          icon={HeartPulse}
        />
        <StatCard
          title="Dependents"
          value={String(totals?.dependents ?? 0)}
          description="Covered family members"
          icon={Activity}
        />
      </div>

      <DataTable
        columns={benefitEnrollmentColumns}
        data={data}
        searchKey="employee"
        searchPlaceholder="Search by employee or plan…"
        caption="Benefit enrollments with employee, plan, tier, premium, and status."
        columnLabels={{
          employee: "Employee",
          plan: "Plan",
          premium: "Premium",
          coverage: "Coverage",
          status: "Status",
        }}
        emptyState={{
          title: "No enrollments yet",
          description: "Enroll an employee in a plan to get started.",
        }}
      />
    </div>
  );
}
