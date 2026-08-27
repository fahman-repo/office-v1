import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { requireUser, requirePermission } from "@/lib/api-guard";
import { recordAudit, snapshot } from "@/lib/audit";
import { eq, sql } from "drizzle-orm";
import {
  updatePlanTaskSchema,
  isTerminalPlanStatus,
} from "@/lib/onboarding";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string; taskId: string }> };

export async function PATCH(request: Request, { params }: Ctx) {
  let actor;
  try { actor = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(actor, "onboarding_plans", "update"); } catch (res) { return res as Response; }
  const { id: planId, taskId } = await params;
  const body = await request.json().catch(() => null);
  const parsed = updatePlanTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid payload", details: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const input = parsed.data;

  const [plan] = await db
    .select()
    .from(schema.onboardingPlans)
    .where(eq(schema.onboardingPlans.id, planId));
  if (!plan) {
    return NextResponse.json({ error: "Plan not found" }, { status: 404 });
  }
  if (isTerminalPlanStatus(plan.status)) {
    return NextResponse.json(
      { error: `Cannot edit tasks on a ${plan.status} plan` },
      { status: 409 },
    );
  }

  const [task] = await db
    .select()
    .from(schema.onboardingPlanTasks)
    .where(eq(schema.onboardingPlanTasks.id, taskId));
  if (!task || task.planId !== planId) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  const newStatus = input.status ?? task.status;
  const isCompleting = newStatus === "completed" && task.status !== "completed";
  const isSkipping = newStatus === "skipped" && task.status !== "skipped";

  const updated = {
    status: newStatus,
    note: input.note !== undefined ? input.note : task.note,
    completedAt:
      newStatus === "completed"
        ? task.completedAt ?? new Date()
        : newStatus === "pending" || newStatus === "in_progress"
          ? null
          : task.completedAt,
    completedBy:
      newStatus === "completed" ? actor.id : task.completedBy,
  };

  await db
    .update(schema.onboardingPlanTasks)
    .set({ ...updated, updatedAt: new Date() })
    .where(eq(schema.onboardingPlanTasks.id, taskId));

  if (isCompleting && task.trainingEnrollmentId) {
    await db
      .update(schema.trainingEnrollments)
      .set({
        status: "completed",
        attendanceScore: 100,
        decidedAt: new Date(),
      })
      .where(eq(schema.trainingEnrollments.id, task.trainingEnrollmentId));
  } else if (isSkipping && task.trainingEnrollmentId) {
    await db
      .update(schema.trainingEnrollments)
      .set({
        status: "cancelled",
        cancelledAt: new Date(),
        cancellationReason: "Skipped from onboarding plan",
      })
      .where(eq(schema.trainingEnrollments.id, task.trainingEnrollmentId));
  }

  const [summary] = await db
    .select({
      total: sql<number>`COUNT(*)`,
      completed: sql<number>`SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END)`,
      skipped: sql<number>`SUM(CASE WHEN status = 'skipped' THEN 1 ELSE 0 END)`,
    })
    .from(schema.onboardingPlanTasks)
    .where(eq(schema.onboardingPlanTasks.planId, planId));

  const remaining =
    (summary?.total ?? 0) -
    (summary?.completed ?? 0) -
    (summary?.skipped ?? 0);

  if (remaining === 0 && (summary?.total ?? 0) > 0 && plan.status !== "completed") {
    await db
      .update(schema.onboardingPlans)
      .set({ status: "completed", completedAt: new Date(), updatedAt: new Date() })
      .where(eq(schema.onboardingPlans.id, planId));
  } else if (plan.status === "not_started") {
    await db
      .update(schema.onboardingPlans)
      .set({ status: "in_progress", updatedAt: new Date() })
      .where(eq(schema.onboardingPlans.id, planId));
  }

  await recordAudit({
    entity: "onboarding_plan_task",
    entityId: taskId,
    action: "update",
    oldValues: snapshot(task as unknown as Record<string, unknown>),
    newValues: snapshot({ ...task, ...updated } as unknown as Record<
      string,
      unknown
    >),
  });

  return NextResponse.json({ data: { taskId, ...updated, summary } });
}
