import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { requireUser, requirePermission } from "@/lib/api-guard";
import { eq, sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Ctx) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "onboarding_plans", "view"); } catch (res) { return res as Response; }
  const { id } = await params;
  const [plan] = await db
    .select({
      id: schema.onboardingPlans.id,
      employeeId: schema.onboardingPlans.employeeId,
      employeeFirstName: schema.employees.firstName,
      employeeLastName: schema.employees.lastName,
      employeeEmail: schema.employees.email,
      employeeNumber: schema.employees.employeeNumber,
      employeeTitle: schema.employees.title,
      templateId: schema.onboardingPlans.templateId,
      templateName: schema.onboardingTemplates.name,
      status: schema.onboardingPlans.status,
      startDate: schema.onboardingPlans.startDate,
      targetCompletionDate: schema.onboardingPlans.targetCompletionDate,
      completedAt: schema.onboardingPlans.completedAt,
      notes: schema.onboardingPlans.notes,
      createdAt: schema.onboardingPlans.createdAt,
      updatedAt: schema.onboardingPlans.updatedAt,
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
    .where(eq(schema.onboardingPlans.id, id));
  if (!plan) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const tasks = await db
    .select({
      id: schema.onboardingPlanTasks.id,
      title: schema.onboardingPlanTasks.title,
      description: schema.onboardingPlanTasks.description,
      category: schema.onboardingPlanTasks.category,
      ownerRole: schema.onboardingPlanTasks.ownerRole,
      dueDate: schema.onboardingPlanTasks.dueDate,
      status: schema.onboardingPlanTasks.status,
      completedAt: schema.onboardingPlanTasks.completedAt,
      completedBy: schema.onboardingPlanTasks.completedBy,
      note: schema.onboardingPlanTasks.note,
      orderIndex: schema.onboardingPlanTasks.orderIndex,
      trainingEnrollmentId: schema.onboardingPlanTasks.trainingEnrollmentId,
      trainingTitle: schema.trainings.title,
      trainingStartAt: schema.trainings.startAt,
    })
    .from(schema.onboardingPlanTasks)
    .leftJoin(
      schema.trainingEnrollments,
      eq(schema.trainingEnrollments.id, schema.onboardingPlanTasks.trainingEnrollmentId),
    )
    .leftJoin(
      schema.trainings,
      eq(schema.trainings.id, schema.trainingEnrollments.trainingId),
    )
    .where(eq(schema.onboardingPlanTasks.planId, id))
    .orderBy(schema.onboardingPlanTasks.orderIndex);

  const summary = await db
    .select({
      total: sql<number>`COUNT(*)`,
      completed: sql<number>`SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END)`,
      skipped: sql<number>`SUM(CASE WHEN status = 'skipped' THEN 1 ELSE 0 END)`,
    })
    .from(schema.onboardingPlanTasks)
    .where(eq(schema.onboardingPlanTasks.planId, id));

  return NextResponse.json({
    data: { ...plan, tasks, summary: summary[0] ?? { total: 0, completed: 0, skipped: 0 } },
  });
}
