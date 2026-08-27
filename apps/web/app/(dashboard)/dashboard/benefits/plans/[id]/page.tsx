import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { eq, asc, desc } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatCurrency, formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const plan = await db
    .select({ name: schema.benefitPlans.name })
    .from(schema.benefitPlans)
    .where(eq(schema.benefitPlans.id, id))
    .limit(1);
  return {
    title: plan[0]?.name ?? "Plan",
  };
}

const statusVariant: Record<string, "success" | "secondary" | "warning" | "outline"> = {
  draft: "outline",
  active: "success",
  suspended: "warning",
  archived: "secondary",
};

export default async function PlanDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const plans = await db
    .select()
    .from(schema.benefitPlans)
    .where(eq(schema.benefitPlans.id, id))
    .limit(1);
  if (plans.length === 0) notFound();
  const plan = plans[0]!;
  const tiers = await db
    .select()
    .from(schema.benefitPlanTiers)
    .where(eq(schema.benefitPlanTiers.planId, id))
    .orderBy(asc(schema.benefitPlanTiers.sortOrder));
  const enrollments = await db
    .select({
      id: schema.benefitEnrollments.id,
      status: schema.benefitEnrollments.status,
      monthlyPremium: schema.benefitEnrollments.monthlyPremium,
      effectiveDate: schema.benefitEnrollments.effectiveDate,
      employeeFirstName: schema.employees.firstName,
      employeeLastName: schema.employees.lastName,
      employeeEmail: schema.employees.email,
      tierName: schema.benefitPlanTiers.name,
    })
    .from(schema.benefitEnrollments)
    .leftJoin(
      schema.employees,
      eq(schema.employees.id, schema.benefitEnrollments.employeeId),
    )
    .leftJoin(
      schema.benefitPlanTiers,
      eq(schema.benefitPlanTiers.id, schema.benefitEnrollments.tierId),
    )
    .where(eq(schema.benefitEnrollments.planId, id))
    .orderBy(desc(schema.benefitEnrollments.createdAt))
    .limit(20);

  return (
    <div className="enter-up space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1
              tabIndex={-1}
              className="text-2xl font-semibold tracking-tight focus:outline-none"
            >
              {plan.name}
            </h1>
            <Badge variant={statusVariant[plan.status] ?? "secondary"} className="capitalize">
              {plan.status}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            {plan.code} · {plan.category}
            {plan.provider ? ` · ${plan.provider}` : ""}
          </p>
          {plan.description ? (
            <p className="mt-2 max-w-2xl text-sm">{plan.description}</p>
          ) : null}
        </div>
        {plan.coverageAmount ? (
          <div className="text-right text-sm">
            <div className="text-muted-foreground">Coverage</div>
            <div className="text-lg font-semibold">
              {formatCurrency(plan.coverageAmount, "IDR")}
            </div>
          </div>
        ) : null}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Tiers</CardTitle>
        </CardHeader>
        <CardContent>
          {tiers.length === 0 ? (
            <p className="text-sm text-muted-foreground">No tiers defined.</p>
          ) : (
            <div className="divide-y">
              {tiers.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between py-2"
                >
                  <div>
                    <div className="font-medium">{t.name}</div>
                    <div className="text-xs text-muted-foreground">
                      EE contribution {t.employeeContributionPct}%
                    </div>
                  </div>
                  <div className="font-medium">
                    {formatCurrency(t.monthlyPremium, t.currency)} /mo
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent enrollments</CardTitle>
        </CardHeader>
        <CardContent>
          {enrollments.length === 0 ? (
            <p className="text-sm text-muted-foreground">No enrollments yet.</p>
          ) : (
            <div className="divide-y">
              {enrollments.map((e) => (
                <div
                  key={e.id}
                  className="flex items-center justify-between py-2 text-sm"
                >
                  <div>
                    <div className="font-medium">
                      {e.employeeFirstName} {e.employeeLastName}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {e.tierName} · since {formatDate(e.effectiveDate)}
                    </div>
                  </div>
                  <Badge variant="secondary" className="capitalize">
                    {e.status}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
