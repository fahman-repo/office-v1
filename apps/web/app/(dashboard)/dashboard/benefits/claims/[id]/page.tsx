import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eq, sql } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { db, schema } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { ClaimDetailTabs } from "@/components/benefits/claim-detail-tabs";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const row = await db
    .select({ providerName: schema.benefitClaims.providerName })
    .from(schema.benefitClaims)
    .where(eq(schema.benefitClaims.id, id))
    .limit(1);
  return { title: row[0]?.providerName ?? "Claim" };
}

export default async function ClaimDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const rows = await db
    .select({
      id: schema.benefitClaims.id,
      status: schema.benefitClaims.status,
      category: schema.benefitClaims.category,
      serviceDate: schema.benefitClaims.serviceDate,
      providerName: schema.benefitClaims.providerName,
      diagnosisCode: schema.benefitClaims.diagnosisCode,
      description: schema.benefitClaims.description,
      amount: schema.benefitClaims.amount,
      currency: schema.benefitClaims.currency,
      createdAt: schema.benefitClaims.createdAt,
      updatedAt: schema.benefitClaims.updatedAt,
      managerDecisionAt: schema.benefitClaims.managerDecisionAt,
      managerDecisionBy: schema.benefitClaims.managerDecisionBy,
      managerComment: schema.benefitClaims.managerComment,
      hrDecisionAt: schema.benefitClaims.hrDecisionAt,
      hrDecisionBy: schema.benefitClaims.hrDecisionBy,
      hrComment: schema.benefitClaims.hrComment,
      paidAt: schema.benefitClaims.paidAt,
      paidBy: schema.benefitClaims.paidBy,
      paymentReference: schema.benefitClaims.paymentReference,
      cancelledAt: schema.benefitClaims.cancelledAt,
      cancellationReason: schema.benefitClaims.cancellationReason,
      employeeFirstName: schema.employees.firstName,
      employeeLastName: schema.employees.lastName,
      employeeEmail: schema.employees.email,
      planName: schema.benefitPlans.name,
      planCode: schema.benefitPlans.code,
      tierName: schema.benefitPlanTiers.name,
      managerName: sql<string | null>`(SELECT e2.first_name || ' ' || e2.last_name FROM employees e2 WHERE e2.id = ${schema.benefitClaims.managerDecisionBy})`,
      hrName: sql<string | null>`(SELECT e3.first_name || ' ' || e3.last_name FROM employees e3 WHERE e3.id = ${schema.benefitClaims.hrDecisionBy})`,
      paidByName: sql<string | null>`(SELECT e4.first_name || ' ' || e4.last_name FROM employees e4 WHERE e4.id = ${schema.benefitClaims.paidBy})`,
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
    .where(eq(schema.benefitClaims.id, id))
    .limit(1);
  if (rows.length === 0) notFound();
  const claim = rows[0]!;

  return (
    <div className="enter-up space-y-4">
      <div>
        <Button asChild variant="ghost" size="sm">
          <Link href="/dashboard/benefits/claims">
            <ArrowLeft aria-hidden="true" className="size-4" />
            Back to claims
          </Link>
        </Button>
      </div>
      <div>
        <h1
          tabIndex={-1}
          className="text-2xl font-semibold tracking-tight focus:outline-none"
        >
          {claim.providerName}
        </h1>
        <p className="text-sm text-muted-foreground">
          Filed by {claim.employeeFirstName} {claim.employeeLastName} against{" "}
          {claim.planName ?? "—"}
        </p>
      </div>
      <ClaimDetailTabs claim={claim} />
    </div>
  );
}
