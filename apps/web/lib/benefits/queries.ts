import "server-only";
import { eq, and, desc, sql, inArray } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { isAdmin, isHrActor } from "@/lib/benefits/permissions";
import type { CurrentUser } from "@/lib/session";

/**
 * Returns the active enrollments for a given employee, joined with the
 * plan and tier display fields. Used by the claim-form enrollment picker.
 */
export async function getActiveEnrollmentsForEmployee(
  employeeId: string,
): Promise<
  Array<{
    id: string;
    planName: string;
    planCode: string;
    planCategory: string;
    tierName: string;
    monthlyPremium: number;
    currency: string;
  }>
> {
  return db
    .select({
      id: schema.benefitEnrollments.id,
      planName: schema.benefitPlans.name,
      planCode: schema.benefitPlans.code,
      planCategory: schema.benefitPlans.category,
      tierName: schema.benefitPlanTiers.name,
      monthlyPremium: schema.benefitEnrollments.monthlyPremium,
      currency: schema.benefitEnrollments.currency,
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
    .where(
      and(
        eq(schema.benefitEnrollments.employeeId, employeeId),
        eq(schema.benefitEnrollments.status, "active"),
      ),
    )
    .orderBy(desc(schema.benefitEnrollments.effectiveDate));
}

/**
 * Returns the claim ids that the actor should see in the approvals inbox.
 * - admin: all claims
 * - manager: claims for direct reports that are pending_manager
 * - HR: all claims that are pending_hr (and approved, for the pay step)
 */
export async function getClaimInboxScope(actor: CurrentUser | null): Promise<{
  pendingManager: string[] | "all";
  pendingHr: string[] | "all";
  approvedForPay: string[] | "all";
}> {
  if (!actor) {
    return { pendingManager: [], pendingHr: [], approvedForPay: [] };
  }
  if (isAdmin(actor)) {
    return { pendingManager: "all", pendingHr: "all", approvedForPay: "all" };
  }
  const reports = await db
    .select({ id: schema.employees.id })
    .from(schema.employees)
    .where(eq(schema.employees.managerId, actor.id));
  const reportIds = reports.map((r) => r.id);

  const isHr = await isHrActor(actor);
  return {
    pendingManager: reportIds,
    pendingHr: isHr ? "all" : [],
    approvedForPay: isHr ? "all" : [],
  };
}
