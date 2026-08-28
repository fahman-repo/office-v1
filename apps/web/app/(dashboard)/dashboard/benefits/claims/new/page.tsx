import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { desc, eq, and } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { ClaimForm, type EnrollmentOption } from "@/components/benefits/claim-form";
import { getActiveEnrollmentsForEmployee } from "@/lib/benefits/queries";
import { resolveCrudPermissions } from "@/lib/permissions/page-guards";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "File a claim",
  description: "Submit a benefit claim against an active enrollment.",
};

export default async function NewClaimPage() {
  const actor = await getCurrentUser();
  if (!actor) notFound();
  const perms = await resolveCrudPermissions(actor, "benefits_claims");
  if (!perms.canCreate) notFound();
  // Surface every active enrollment across all employees so any actor can
  // file on behalf of a requester in the demo. The picker carries the
  // employeeId along with the enrollment.
  const enrollments = await db
    .select({
      id: schema.benefitEnrollments.id,
      employeeId: schema.benefitEnrollments.employeeId,
      planName: schema.benefitPlans.name,
      planCode: schema.benefitPlans.code,
      planCategory: schema.benefitPlans.category,
      tierName: schema.benefitPlanTiers.name,
    })
    .from(schema.benefitEnrollments)
    .innerJoin(
      schema.benefitPlans,
      eq(schema.benefitPlans.id, schema.benefitEnrollments.planId),
    )
    .innerJoin(
      schema.benefitPlanTiers,
      eq(schema.benefitPlanTiers.id, schema.benefitEnrollments.tierId),
    )
    .where(eq(schema.benefitEnrollments.status, "active"))
    .orderBy(desc(schema.benefitEnrollments.effectiveDate));

  const options: EnrollmentOption[] = enrollments.map((e) => ({
    id: e.id,
    employeeId: e.employeeId,
    planName: e.planName,
    planCode: e.planCode,
    planCategory: e.planCategory,
    tierName: e.tierName,
  }));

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
          File a claim
        </h1>
        <p className="text-sm text-muted-foreground">
          Pick the enrollment you&apos;re claiming against, then add the
          service details. Save as a draft to edit later, or submit now to
          route it through manager → HR.
        </p>
      </div>
      <ClaimForm enrollments={options} />
    </div>
  );
}
