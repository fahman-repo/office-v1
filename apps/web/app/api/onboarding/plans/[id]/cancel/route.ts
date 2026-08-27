import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { requireUser, requirePermission } from "@/lib/api-guard";
import { recordAudit, snapshot } from "@/lib/audit";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(_request: Request, { params }: Ctx) {
  let actor;
  try { actor = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(actor, "onboarding_plans", "update"); } catch (res) { return res as Response; }
  const { id } = await params;
  const [plan] = await db
    .select()
    .from(schema.onboardingPlans)
    .where(eq(schema.onboardingPlans.id, id));
  if (!plan) {
    return NextResponse.json({ error: "Plan not found" }, { status: 404 });
  }
  if (plan.status === "cancelled") {
    return NextResponse.json(
      { error: "Plan is already cancelled" },
      { status: 409 },
    );
  }

  await db
    .update(schema.onboardingPlans)
    .set({ status: "cancelled", updatedAt: new Date() })
    .where(eq(schema.onboardingPlans.id, id));

  await db
    .update(schema.employees)
    .set({ status: "active", updatedAt: new Date() })
    .where(eq(schema.employees.id, plan.employeeId));

  const taskEnrollments = await db
    .select({ enrollmentId: schema.onboardingPlanTasks.trainingEnrollmentId })
    .from(schema.onboardingPlanTasks)
    .where(eq(schema.onboardingPlanTasks.planId, id));

  const enrollmentIds = taskEnrollments
    .map((t) => t.enrollmentId)
    .filter((v): v is string => !!v);

  if (enrollmentIds.length > 0) {
    for (const enrollmentId of enrollmentIds) {
      await db
        .update(schema.trainingEnrollments)
        .set({
          status: "cancelled",
          cancelledAt: new Date(),
          cancellationReason: "Onboarding plan cancelled",
        })
        .where(eq(schema.trainingEnrollments.id, enrollmentId));
    }
  }

  await recordAudit({
    entity: "onboarding_plan",
    entityId: plan.id,
    action: "update",
    oldValues: snapshot(plan as unknown as Record<string, unknown>),
    newValues: snapshot({
      ...plan,
      status: "cancelled",
    } as unknown as Record<string, unknown>),
  });

  return NextResponse.json({ data: { planId: plan.id } });
}
