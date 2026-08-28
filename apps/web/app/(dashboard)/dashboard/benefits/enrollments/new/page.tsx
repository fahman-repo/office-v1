import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { asc, sql } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { db, schema } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { EnrollmentForm } from "@/components/benefits/enrollment-form";
import { resolveCrudPermissions } from "@/lib/permissions/page-guards";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "New enrollment",
  description: "Enroll an employee in a benefit plan.",
};

export default async function NewEnrollmentPage() {
  const actor = await getCurrentUser();
  if (!actor) notFound();
  const perms = await resolveCrudPermissions(actor, "benefits_enrollments");
  if (!perms.canCreate) notFound();
  const [employees, plans] = await Promise.all([
    db
      .select({
        id: schema.employees.id,
        name: sql<string>`${schema.employees.firstName} || ' ' || ${schema.employees.lastName}`,
        email: schema.employees.email,
      })
      .from(schema.employees)
      .orderBy(schema.employees.firstName),
    db
      .select({
        id: schema.benefitPlans.id,
        name: schema.benefitPlans.name,
        code: schema.benefitPlans.code,
        category: schema.benefitPlans.category,
        status: schema.benefitPlans.status,
      })
      .from(schema.benefitPlans)
      .orderBy(asc(schema.benefitPlans.name)),
  ]);

  const allTiers = await db
    .select({
      id: schema.benefitPlanTiers.id,
      planId: schema.benefitPlanTiers.planId,
      name: schema.benefitPlanTiers.name,
      monthlyPremium: schema.benefitPlanTiers.monthlyPremium,
      sortOrder: schema.benefitPlanTiers.sortOrder,
    })
    .from(schema.benefitPlanTiers)
    .orderBy(asc(schema.benefitPlanTiers.sortOrder));
  const tiersByPlan = new Map<string, typeof allTiers>();
  for (const t of allTiers) {
    const arr = tiersByPlan.get(t.planId) ?? [];
    arr.push(t);
    tiersByPlan.set(t.planId, arr);
  }
  const planOptions = plans.map((p) => ({
    ...p,
    tiers: (tiersByPlan.get(p.id) ?? []).map((t) => ({
      id: t.id,
      name: t.name,
      monthlyPremium: t.monthlyPremium,
    })),
  }));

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
          Enroll an employee
        </h1>
        <p className="text-sm text-muted-foreground">
          Pick a plan and tier, set the effective date, and add any covered
          dependents. The enrollment is confirmed immediately.
        </p>
      </div>
      <EnrollmentForm employees={employees} plans={planOptions} />
    </div>
  );
}
