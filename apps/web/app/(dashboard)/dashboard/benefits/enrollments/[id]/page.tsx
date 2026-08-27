import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eq, asc, desc } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { db, schema } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { EnrollmentDetailTabs } from "@/components/benefits/enrollment-detail-tabs";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const row = await db
    .select({
      firstName: schema.employees.firstName,
      lastName: schema.employees.lastName,
      planName: schema.benefitPlans.name,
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
    .where(eq(schema.benefitEnrollments.id, id))
    .limit(1);
  const r = row[0];
  return {
    title: r?.firstName
      ? `${r.firstName} ${r.lastName ?? ""} · ${r.planName ?? "Enrollment"}`
      : "Enrollment",
  };
}

export default async function EnrollmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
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
      decisionNote: schema.benefitEnrollments.decisionNote,
      decidedAt: schema.benefitEnrollments.decidedAt,
      employeeFirstName: schema.employees.firstName,
      employeeLastName: schema.employees.lastName,
      planName: schema.benefitPlans.name,
      tierName: schema.benefitPlanTiers.name,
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
    .where(eq(schema.benefitEnrollments.id, id))
    .limit(1);
  if (rows.length === 0) notFound();
  const e = rows[0]!;

  const dependents = await db
    .select()
    .from(schema.benefitDependents)
    .where(eq(schema.benefitDependents.enrollmentId, id))
    .orderBy(asc(schema.benefitDependents.createdAt));
  const claims = await db
    .select({
      id: schema.benefitClaims.id,
      category: schema.benefitClaims.category,
      serviceDate: schema.benefitClaims.serviceDate,
      amount: schema.benefitClaims.amount,
      currency: schema.benefitClaims.currency,
      status: schema.benefitClaims.status,
    })
    .from(schema.benefitClaims)
    .where(eq(schema.benefitClaims.enrollmentId, id))
    .orderBy(desc(schema.benefitClaims.serviceDate));

  return (
    <div className="enter-up space-y-4">
      <div>
        <Button asChild variant="ghost" size="sm">
          <Link href="/dashboard/benefits/enrollments">
            <ArrowLeft aria-hidden="true" className="size-4" />
            Back to enrollments
          </Link>
        </Button>
      </div>
      <div>
        <h1
          tabIndex={-1}
          className="text-2xl font-semibold tracking-tight focus:outline-none"
        >
          {e.employeeFirstName} {e.employeeLastName} · {e.planName}
        </h1>
        <p className="text-sm text-muted-foreground">
          {e.tierName} · status {e.status}
        </p>
      </div>
      <EnrollmentDetailTabs
        enrollmentId={e.id}
        employeeName={`${e.employeeFirstName ?? ""} ${e.employeeLastName ?? ""}`.trim()}
        planName={e.planName ?? ""}
        tierName={e.tierName ?? ""}
        monthlyPremium={e.monthlyPremium}
        currency={e.currency}
        effectiveDate={e.effectiveDate}
        endDate={e.endDate}
        status={e.status}
        decisionNote={e.decisionNote}
        decidedAt={e.decidedAt}
        dependents={dependents}
        claims={claims}
      />
    </div>
  );
}
