import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { OnboardingPlansDataTable } from "@/components/onboarding/onboarding-plans-data-table";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Onboarding plans",
  description: "Track every onboarding plan across new hires.",
};

type Row = {
  id: string;
  status: string;
  startDate: Date;
  completedAt: Date | null;
  targetCompletionDate: Date | null;
  employeeId: string;
  employeeFirstName: string | null;
  employeeLastName: string | null;
  employeeNumber: string | null;
  templateId: string | null;
  templateName: string | null;
  totalTasks: number;
  completedTasks: number;
  skippedTasks: number;
};

export default async function PlansListPage() {
  const rows: Row[] = await db
    .select({
      id: schema.onboardingPlans.id,
      status: schema.onboardingPlans.status,
      startDate: schema.onboardingPlans.startDate,
      completedAt: schema.onboardingPlans.completedAt,
      targetCompletionDate: schema.onboardingPlans.targetCompletionDate,
      employeeId: schema.onboardingPlans.employeeId,
      employeeFirstName: schema.employees.firstName,
      employeeLastName: schema.employees.lastName,
      employeeNumber: schema.employees.employeeNumber,
      templateId: schema.onboardingPlans.templateId,
      templateName: schema.onboardingTemplates.name,
      totalTasks: sql<number>`(SELECT COUNT(*) FROM onboarding_plan_tasks t WHERE t.plan_id = ${schema.onboardingPlans.id})`,
      completedTasks: sql<number>`(SELECT COUNT(*) FROM onboarding_plan_tasks t WHERE t.plan_id = ${schema.onboardingPlans.id} AND t.status = 'completed')`,
      skippedTasks: sql<number>`(SELECT COUNT(*) FROM onboarding_plan_tasks t WHERE t.plan_id = ${schema.onboardingPlans.id} AND t.status = 'skipped')`,
    })
    .from(schema.onboardingPlans)
    .leftJoin(
      schema.employees,
      eq(schema.employees.id, schema.onboardingPlans.employeeId),
    )
    .leftJoin(
      schema.onboardingTemplates,
      eq(schema.onboardingTemplates.id, schema.onboardingPlans.templateId),
    )
    .orderBy(desc(schema.onboardingPlans.createdAt));

  return (
    <div className="enter-up space-y-4">
      <div>
        <h1
          tabIndex={-1}
          className="text-2xl font-semibold tracking-tight focus:outline-none"
        >
          Onboarding plans
        </h1>
        <p className="text-sm text-muted-foreground">
          Every plan, across statuses. Click an employee to open the plan.
        </p>
      </div>

      <OnboardingPlansDataTable rows={rows} />
    </div>
  );
}
