import type { Metadata } from "next";
import { Plus, Receipt, Clock, CheckCircle2, Wallet } from "lucide-react";
import { desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { DataTable } from "@/components/data-table/data-table";
import { StatCard } from "@/components/dashboard/stat-card";
import { Button } from "@/components/ui/button";
import {
  benefitClaimColumns,
  type BenefitClaimRow,
} from "@/components/data-table/columns/benefit-claims-columns";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Benefits claims",
  description: "Claims filed against benefit plans, with matrix approval status.",
};

export default async function ClaimsPage() {
  const rows = await db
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
    .orderBy(desc(schema.benefitClaims.createdAt));

  const [totals] = await db
    .select({
      total: sql<number>`COUNT(*)`,
      pending: sql<number>`SUM(CASE WHEN status IN ('pending_manager', 'pending_hr') THEN 1 ELSE 0 END)`,
      approved: sql<number>`SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END)`,
      paid: sql<number>`SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END)`,
    })
    .from(schema.benefitClaims);

  const data: BenefitClaimRow[] = rows.map((r) => ({ ...r }));

  return (
    <div className="enter-up space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1
            tabIndex={-1}
            className="text-2xl font-semibold tracking-tight focus:outline-none"
          >
            Benefits claims
          </h1>
          <p className="text-sm text-muted-foreground">
            Claims filed against an enrolled plan. Approved by the direct
            manager, then HR, before being marked as paid.
          </p>
        </div>
        <Button asChild>
          <a href="/dashboard/benefits/claims/new">
            <Plus aria-hidden="true" className="size-4" />
            File a claim
          </a>
        </Button>
      </div>

      <div className="stagger grid gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total"
          value={String(totals?.total ?? 0)}
          description="All time"
          icon={Receipt}
        />
        <StatCard
          title="Pending"
          value={String(totals?.pending ?? 0)}
          description="Awaiting manager or HR"
          icon={Clock}
        />
        <StatCard
          title="Approved"
          value={String(totals?.approved ?? 0)}
          description="Ready to be paid"
          icon={CheckCircle2}
        />
        <StatCard
          title="Paid"
          value={String(totals?.paid ?? 0)}
          description="Settled"
          icon={Wallet}
        />
      </div>

      <DataTable
        columns={benefitClaimColumns}
        data={data}
        searchKey="service"
        searchPlaceholder="Search by provider, employee, or description…"
        caption="All benefit claims with their matrix-approval status."
        columnLabels={{
          requester: "Employee",
          service: "Service",
          amount: "Amount",
          plan: "Plan",
          status: "Status",
          submitted: "Submitted",
          actions: "",
        }}
        emptyState={{
          title: "No claims yet",
          description: "File the first claim to see it appear here.",
        }}
      />
    </div>
  );
}
