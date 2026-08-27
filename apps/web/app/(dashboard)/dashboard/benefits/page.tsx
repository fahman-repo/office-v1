import type { Metadata } from "next";
import { HeartPulse, Users, Receipt, Wallet } from "lucide-react";
import { desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { DataTable } from "@/components/data-table/data-table";
import { StatCard } from "@/components/dashboard/stat-card";
import {
  benefitClaimColumns,
  type BenefitClaimRow,
} from "@/components/data-table/columns/benefit-claims-columns";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Benefits",
  description:
    "Health insurance, benefits enrollment, and claims processing — overview.",
};

export default async function BenefitsOverviewPage() {
  const [totals] = await db
    .select({
      activePlans: sql<number>`SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END)`,
      activeEnrollments: sql<number>`(SELECT COUNT(*) FROM benefit_enrollments WHERE status = 'active')`,
      pendingClaims: sql<number>`(SELECT COUNT(*) FROM benefit_claims WHERE status IN ('pending_manager', 'pending_hr'))`,
      paidThisMonth: sql<number>`COALESCE((SELECT SUM(amount) FROM benefit_claims WHERE status = 'paid' AND paid_at >= ${Math.floor(Date.now() / 1000) - 30 * 24 * 60 * 60}), 0)`,
    })
    .from(schema.benefitPlans);

  const recentClaims = await db
    .select({
      id: schema.benefitClaims.id,
      enrollmentId: schema.benefitClaims.enrollmentId,
      employeeId: schema.benefitClaims.employeeId,
      category: schema.benefitClaims.category,
      serviceDate: schema.benefitClaims.serviceDate,
      providerName: schema.benefitClaims.providerName,
      diagnosisCode: schema.benefitClaims.diagnosisCode,
      description: schema.benefitClaims.description,
      amount: schema.benefitClaims.amount,
      currency: schema.benefitClaims.currency,
      status: schema.benefitClaims.status,
      managerDecisionBy: schema.benefitClaims.managerDecisionBy,
      managerDecisionAt: schema.benefitClaims.managerDecisionAt,
      managerComment: schema.benefitClaims.managerComment,
      hrDecisionBy: schema.benefitClaims.hrDecisionBy,
      hrDecisionAt: schema.benefitClaims.hrDecisionAt,
      hrComment: schema.benefitClaims.hrComment,
      paidAt: schema.benefitClaims.paidAt,
      paidBy: schema.benefitClaims.paidBy,
      paymentReference: schema.benefitClaims.paymentReference,
      cancelledAt: schema.benefitClaims.cancelledAt,
      cancellationReason: schema.benefitClaims.cancellationReason,
      createdAt: schema.benefitClaims.createdAt,
      updatedAt: schema.benefitClaims.updatedAt,
      employeeFirstName: schema.employees.firstName,
      employeeLastName: schema.employees.lastName,
      employeeEmail: schema.employees.email,
      planName: schema.benefitPlans.name,
      planCode: schema.benefitPlans.code,
      tierName: schema.benefitPlanTiers.name,
      managerName: sql<string | null>`(SELECT e2.first_name || ' ' || e2.last_name FROM employees e2 WHERE e2.id = ${schema.benefitClaims.managerDecisionBy})`,
      hrName: sql<string | null>`(SELECT e3.first_name || ' ' || e3.last_name FROM employees e3 WHERE e3.id = ${schema.benefitClaims.hrDecisionBy})`,
    })
    .from(schema.benefitClaims)
    .leftJoin(
      schema.employees,
      eq(schema.employees.id, schema.benefitClaims.employeeId),
    )
    .leftJoin(
      schema.benefitEnrollments,
      eq(schema.benefitEnrollments.id, schema.benefitClaims.enrollmentId),
    )
    .leftJoin(
      schema.benefitPlans,
      eq(schema.benefitPlans.id, schema.benefitEnrollments.planId),
    )
    .leftJoin(
      schema.benefitPlanTiers,
      eq(schema.benefitPlanTiers.id, schema.benefitEnrollments.tierId),
    )
    .orderBy(desc(schema.benefitClaims.createdAt))
    .limit(8);

  const data: BenefitClaimRow[] = recentClaims.map((r) => ({ ...r }));

  return (
    <div className="enter-up space-y-4">
      <div>
        <h1
          tabIndex={-1}
          className="text-2xl font-semibold tracking-tight focus:outline-none"
        >
          Benefits
        </h1>
        <p className="text-sm text-muted-foreground">
          Health insurance, benefits enrollment, and claims processing.
        </p>
      </div>

      <div className="stagger grid gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Active plans"
          value={String(totals?.activePlans ?? 0)}
          description="Available to enroll"
          icon={HeartPulse}
        />
        <StatCard
          title="Active enrollments"
          value={String(totals?.activeEnrollments ?? 0)}
          description="Employees currently covered"
          icon={Users}
        />
        <StatCard
          title="Claims pending"
          value={String(totals?.pendingClaims ?? 0)}
          description="Awaiting manager or HR"
          icon={Receipt}
        />
        <StatCard
          title="Paid (30d)"
          value={`Rp${Math.round(Number(totals?.paidThisMonth ?? 0)).toLocaleString("id-ID")}`}
          description="Settled in the last month"
          icon={Wallet}
        />
      </div>

      <DataTable
        columns={benefitClaimColumns}
        data={data}
        searchKey="service"
        searchPlaceholder="Search claims by provider, employee, or description…"
        caption="Most recent claims across all plans."
        columnLabels={{
          requester: "Employee",
          service: "Service",
          amount: "Amount",
          plan: "Plan",
          status: "Status",
          submitted: "Submitted",
          actions: "Actions",
        }}
        emptyState={{
          title: "No claims yet",
          description: "File the first claim to see it appear here.",
        }}
      />
    </div>
  );
}
