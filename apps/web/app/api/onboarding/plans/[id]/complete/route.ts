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
  if (plan.status === "completed") {
    return NextResponse.json(
      { error: "Plan is already completed" },
      { status: 409 },
    );
  }
  if (plan.status === "cancelled") {
    return NextResponse.json(
      { error: "Cannot complete a cancelled plan" },
      { status: 409 },
    );
  }

  await db
    .update(schema.onboardingPlans)
    .set({ status: "completed", completedAt: new Date(), updatedAt: new Date() })
    .where(eq(schema.onboardingPlans.id, id));

  const [employee] = await db
    .update(schema.employees)
    .set({ status: "active", updatedAt: new Date() })
    .where(eq(schema.employees.id, plan.employeeId))
    .returning();

  await recordAudit({
    entity: "onboarding_plan",
    entityId: plan.id,
    action: "update",
    oldValues: snapshot(plan as unknown as Record<string, unknown>),
    newValues: snapshot({
      ...plan,
      status: "completed",
      completedAt: new Date(),
    } as unknown as Record<string, unknown>),
  });
  if (employee) {
    await recordAudit({
      entity: "employee",
      entityId: employee.id,
      action: "update",
      oldValues: { status: "onboarding" },
      newValues: { status: "active" },
    });
  }

  return NextResponse.json({ data: { planId: plan.id, employee } });
}
