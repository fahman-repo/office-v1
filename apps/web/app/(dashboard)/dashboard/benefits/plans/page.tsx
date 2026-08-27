import type { Metadata } from "next";
import { Plus, HeartPulse } from "lucide-react";
import { desc } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { DataTable } from "@/components/data-table/data-table";
import { StatCard } from "@/components/dashboard/stat-card";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  benefitPlanColumns,
  type BenefitPlanRow,
} from "@/components/data-table/columns/benefit-plans-columns";
import { BenefitPlanForm } from "@/components/benefits/benefit-plan-form";
import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Benefit plans",
  description: "Catalog of health, dental, vision, and other benefit plans.",
};

export default async function PlansPage() {
  const rows = await db
    .select({
      id: schema.benefitPlans.id,
      name: schema.benefitPlans.name,
      code: schema.benefitPlans.code,
      category: schema.benefitPlans.category,
      description: schema.benefitPlans.description,
      provider: schema.benefitPlans.provider,
      status: schema.benefitPlans.status,
      coverageAmount: schema.benefitPlans.coverageAmount,
      createdAt: schema.benefitPlans.createdAt,
      updatedAt: schema.benefitPlans.updatedAt,
      tierCount: sql<number>`(SELECT COUNT(*) FROM ${schema.benefitPlanTiers} WHERE ${schema.benefitPlanTiers.planId} = ${schema.benefitPlans.id})`,
      activeEnrollmentCount: sql<number>`(SELECT COUNT(*) FROM ${schema.benefitEnrollments} WHERE ${schema.benefitEnrollments.planId} = ${schema.benefitPlans.id} AND ${schema.benefitEnrollments.status} = 'active')`,
    })
    .from(schema.benefitPlans)
    .orderBy(desc(schema.benefitPlans.createdAt));

  const [totals] = await db
    .select({
      total: sql<number>`COUNT(*)`,
      active: sql<number>`SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END)`,
      health: sql<number>`SUM(CASE WHEN category = 'health' THEN 1 ELSE 0 END)`,
    })
    .from(schema.benefitPlans);

  const data: BenefitPlanRow[] = rows.map((r) => ({ ...r }));

  return (
    <div className="enter-up space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1
            tabIndex={-1}
            className="text-2xl font-semibold tracking-tight focus:outline-none"
          >
            Benefit plans
          </h1>
          <p className="text-sm text-muted-foreground">
            Catalog of health, dental, vision, and other benefits offered to
            employees.
          </p>
        </div>
        <Sheet>
          <SheetTrigger asChild>
            <Button>
              <Plus aria-hidden="true" className="size-4" />
              New plan
            </Button>
          </SheetTrigger>
          <SheetContent className="w-full overflow-y-auto sm:max-w-2xl">
            <SheetHeader>
              <SheetTitle>New benefit plan</SheetTitle>
              <SheetDescription>
                Create a new plan with at least one tier. Employees can be
                enrolled against it once it&apos;s active.
              </SheetDescription>
            </SheetHeader>
            <div className="mt-4">
              <BenefitPlanForm />
            </div>
          </SheetContent>
        </Sheet>
      </div>

      <div className="stagger grid gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          title="Total plans"
          value={String(totals?.total ?? 0)}
          description="All statuses"
          icon={HeartPulse}
        />
        <StatCard
          title="Active"
          value={String(totals?.active ?? 0)}
          description="Available for enrollment"
          icon={HeartPulse}
        />
        <StatCard
          title="Health plans"
          value={String(totals?.health ?? 0)}
          description="Medical coverage"
          icon={HeartPulse}
        />
      </div>

      <DataTable
        columns={benefitPlanColumns}
        data={data}
        searchKey="name"
        searchPlaceholder="Search by name, code, or provider…"
        caption="Benefit plan catalog with provider, status, and adoption."
        columnLabels={{
          name: "Plan",
          category: "Category",
          provider: "Provider",
          tiers: "Tiers",
          enrollments: "Enrollments",
          status: "Status",
          actions: "",
        }}
        emptyState={{
          title: "No plans yet",
          description: "Create your first benefit plan to get started.",
        }}
      />
    </div>
  );
}
