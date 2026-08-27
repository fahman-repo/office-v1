import type { Metadata } from "next";
import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { HiresTable } from "@/components/onboarding/hires-table";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Active hires",
  description: "New hires awaiting or running an onboarding plan.",
};

export default async function ActiveHiresPage() {
  const [employees, templates, onboardingHires] = await Promise.all([
    db
      .select({
        id: schema.employees.id,
        firstName: schema.employees.firstName,
        lastName: schema.employees.lastName,
        email: schema.employees.email,
        employeeNumber: schema.employees.employeeNumber,
        avatarUrl: schema.employees.avatarUrl,
        hireDate: schema.employees.hireDate,
        status: schema.employees.status,
      })
      .from(schema.employees)
      .where(eq(schema.employees.status, "onboarding"))
      .orderBy(schema.employees.firstName),
    db
      .select({
        id: schema.onboardingTemplates.id,
        name: schema.onboardingTemplates.name,
        departmentId: schema.onboardingTemplates.departmentId,
      })
      .from(schema.onboardingTemplates)
      .orderBy(schema.onboardingTemplates.name),
    db
      .select({
        employeeId: schema.onboardingPlans.employeeId,
        planId: schema.onboardingPlans.id,
        planStatus: schema.onboardingPlans.status,
        totalTasks: sql<number>`(SELECT COUNT(*) FROM onboarding_plan_tasks t WHERE t.plan_id = ${schema.onboardingPlans.id})`,
        completedTasks: sql<number>`(SELECT COUNT(*) FROM onboarding_plan_tasks t WHERE t.plan_id = ${schema.onboardingPlans.id} AND t.status = 'completed')`,
      })
      .from(schema.onboardingPlans)
      .leftJoin(
        schema.employees,
        eq(schema.employees.id, schema.onboardingPlans.employeeId),
      )
      .where(eq(schema.employees.status, "onboarding")),
  ]);

  const planByEmployee = new Map(
    onboardingHires.map((p) => [p.employeeId, p]),
  );

  return (
    <div className="enter-up space-y-4">
      <div>
        <h1
          tabIndex={-1}
          className="text-2xl font-semibold tracking-tight focus:outline-none"
        >
          Active hires
        </h1>
        <p className="text-sm text-muted-foreground">
          Employees currently in onboarding. Start a plan for anyone who doesn&apos;t
          have one yet.
        </p>
      </div>

      <HiresTable
        employees={employees}
        templates={templates}
        planByEmployee={Object.fromEntries(
          Array.from(planByEmployee.entries()).map(([k, v]) => [k, v]),
        )}
      />
    </div>
  );
}
