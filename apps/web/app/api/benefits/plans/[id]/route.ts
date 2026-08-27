import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq, asc, sql } from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requirePermission } from "@/lib/api-guard";
import {
  BENEFIT_CATEGORIES,
  BENEFIT_PLAN_STATUSES,
} from "@office/db/schema";

export const dynamic = "force-dynamic";

type PlanStatus = (typeof BENEFIT_PLAN_STATUSES)[number];

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "benefits_plans", "view"); } catch (res) { return res as Response; }
  const { id } = await params;
  const rows = await db
    .select()
    .from(schema.benefitPlans)
    .where(eq(schema.benefitPlans.id, id))
    .limit(1);
  if (rows.length === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const tiers = await db
    .select()
    .from(schema.benefitPlanTiers)
    .where(eq(schema.benefitPlanTiers.planId, id))
    .orderBy(asc(schema.benefitPlanTiers.sortOrder));
  const enrollmentCount = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(schema.benefitEnrollments)
    .where(eq(schema.benefitEnrollments.planId, id));
  return NextResponse.json({
    plan: rows[0],
    tiers,
    enrollmentCount: enrollmentCount[0]?.count ?? 0,
  });
}

const tierInput = z.object({
  name: z.string().min(1).max(80),
  monthlyPremium: z.number().nonnegative(),
  currency: z.string().min(1).max(8).default("IDR"),
  employeeContributionPct: z.number().min(0).max(100).default(100),
  sortOrder: z.number().int().nonnegative().default(0),
});

const updateSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  description: z.string().max(2000).optional().nullable(),
  provider: z.string().max(120).optional().nullable(),
  category: z.enum(BENEFIT_CATEGORIES).optional(),
  status: z.enum(BENEFIT_PLAN_STATUSES).optional(),
  coverageAmount: z.number().nonnegative().optional().nullable(),
  tiers: z.array(tierInput).min(1).max(8).optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "benefits_plans", "update"); } catch (res) { return res as Response; }
  const { id } = await params;
  const body = await request.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const data = parsed.data;

  const existing = await db
    .select()
    .from(schema.benefitPlans)
    .where(eq(schema.benefitPlans.id, id))
    .limit(1);
  if (existing.length === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const plan = existing[0]!;

  try {
    const result = await db.transaction(async (tx) => {
      const updates: Record<string, unknown> = { updatedAt: new Date() };
      if (data.name !== undefined) updates.name = data.name;
      if (data.description !== undefined)
        updates.description = data.description;
      if (data.provider !== undefined) updates.provider = data.provider;
      if (data.category !== undefined) updates.category = data.category;
      if (data.status !== undefined) updates.status = data.status;
      if (data.coverageAmount !== undefined)
        updates.coverageAmount = data.coverageAmount;

      let updatedPlan = plan;
      if (Object.keys(updates).length > 0) {
        const [upd] = await tx
          .update(schema.benefitPlans)
          .set(updates)
          .where(eq(schema.benefitPlans.id, id))
          .returning();
        updatedPlan = upd!;
      }

      if (data.tiers) {
        await tx
          .delete(schema.benefitPlanTiers)
          .where(eq(schema.benefitPlanTiers.planId, id));
        await tx.insert(schema.benefitPlanTiers).values(
          data.tiers.map((t) => ({
            planId: id,
            name: t.name,
            monthlyPremium: t.monthlyPremium,
            currency: t.currency,
            employeeContributionPct: t.employeeContributionPct,
            sortOrder: t.sortOrder,
          })),
        );
      }

      const tiers = await tx
        .select()
        .from(schema.benefitPlanTiers)
        .where(eq(schema.benefitPlanTiers.planId, id))
        .orderBy(asc(schema.benefitPlanTiers.sortOrder));
      return { plan: updatedPlan, tiers };
    });

    void recordAudit({
      entity: "benefit_plan",
      entityId: id,
      action: "update",
      oldValues: snapshot(plan as Record<string, unknown>),
      newValues: snapshot(result.plan as Record<string, unknown>),
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed" },
      { status: 409 },
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "benefits_plans", "delete"); } catch (res) { return res as Response; }
  const { id } = await params;
  const existing = await db
    .select()
    .from(schema.benefitPlans)
    .where(eq(schema.benefitPlans.id, id))
    .limit(1);
  if (existing.length === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const plan = existing[0]!;
  if (plan.status === ("active" as PlanStatus)) {
    return NextResponse.json(
      {
        error:
          "Cannot delete an active plan. Archive it first to keep historical enrollments intact.",
      },
      { status: 409 },
    );
  }
  try {
    await db.delete(schema.benefitPlans).where(eq(schema.benefitPlans.id, id));
    void recordAudit({
      entity: "benefit_plan",
      entityId: id,
      action: "delete",
      oldValues: snapshot(plan as Record<string, unknown>),
      newValues: null,
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Delete failed" },
      { status: 409 },
    );
  }
}
