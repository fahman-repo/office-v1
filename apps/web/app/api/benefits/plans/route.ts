import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { desc, like, or, eq, and, sql } from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requirePermission } from "@/lib/api-guard";
import {
  BENEFIT_CATEGORIES,
  BENEFIT_PLAN_STATUSES,
} from "@office/db/schema";

export const dynamic = "force-dynamic";

type PlanCategory = (typeof BENEFIT_CATEGORIES)[number];
type PlanStatus = (typeof BENEFIT_PLAN_STATUSES)[number];

export async function GET(request: Request) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "benefits_plans", "view"); } catch (res) { return res as Response; }
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") ?? undefined;
  const category = searchParams.get("category") ?? undefined;
  const status = searchParams.get("status") ?? undefined;

  const filters = [];
  if (q) {
    filters.push(
      or(
        like(schema.benefitPlans.name, `%${q}%`),
        like(schema.benefitPlans.code, `%${q}%`),
        like(schema.benefitPlans.provider, `%${q}%`),
        like(schema.benefitPlans.description, `%${q}%`),
      ),
    );
  }
  if (category) {
    filters.push(eq(schema.benefitPlans.category, category as PlanCategory));
  }
  if (status) {
    filters.push(eq(schema.benefitPlans.status, status as PlanStatus));
  }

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
      createdBy: schema.benefitPlans.createdBy,
      createdAt: schema.benefitPlans.createdAt,
      updatedAt: schema.benefitPlans.updatedAt,
      tierCount: sql<number>`(SELECT COUNT(*) FROM ${schema.benefitPlanTiers} WHERE ${schema.benefitPlanTiers.planId} = ${schema.benefitPlans.id})`,
      activeEnrollmentCount: sql<number>`(SELECT COUNT(*) FROM ${schema.benefitEnrollments} WHERE ${schema.benefitEnrollments.planId} = ${schema.benefitPlans.id} AND ${schema.benefitEnrollments.status} = 'active')`,
    })
    .from(schema.benefitPlans)
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(desc(schema.benefitPlans.createdAt));

  return NextResponse.json(rows);
}

const tierInput = z.object({
  name: z.string().min(1).max(80),
  monthlyPremium: z.number().nonnegative(),
  currency: z.string().min(1).max(8).default("IDR"),
  employeeContributionPct: z.number().min(0).max(100).default(100),
  sortOrder: z.number().int().nonnegative().default(0),
});

const createSchema = z.object({
  name: z.string().min(1).max(120),
  code: z
    .string()
    .min(1)
    .max(40)
    .regex(/^[A-Z0-9-]+$/, "Code must be uppercase letters, digits, or dashes"),
  category: z.enum(BENEFIT_CATEGORIES),
  description: z.string().max(2000).optional().nullable(),
  provider: z.string().max(120).optional().nullable(),
  status: z.enum(BENEFIT_PLAN_STATUSES).default("active"),
  coverageAmount: z.number().nonnegative().optional().nullable(),
  tiers: z.array(tierInput).min(1).max(8),
});

export async function POST(request: Request) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "benefits_plans", "create"); } catch (res) { return res as Response; }
  const body = await request.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const data = parsed.data;

  try {
    const result = await db.transaction(async (tx) => {
      const [plan] = await tx
        .insert(schema.benefitPlans)
        .values({
          name: data.name,
          code: data.code,
          category: data.category,
          description: data.description ?? null,
          provider: data.provider ?? null,
          status: data.status,
          coverageAmount: data.coverageAmount ?? null,
        })
        .returning();
      const insertedTiers = await tx
        .insert(schema.benefitPlanTiers)
        .values(
          data.tiers.map((t) => ({
            planId: plan!.id,
            name: t.name,
            monthlyPremium: t.monthlyPremium,
            currency: t.currency,
            employeeContributionPct: t.employeeContributionPct,
            sortOrder: t.sortOrder,
          })),
        )
        .returning();
      return { plan, tiers: insertedTiers };
    });

    void recordAudit({
      entity: "benefit_plan",
      entityId: result.plan.id,
      action: "create",
      oldValues: null,
      newValues: snapshot(result.plan as Record<string, unknown>),
    });
    return NextResponse.json(
      { plan: result.plan, tiers: result.tiers },
      { status: 201 },
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Insert failed" },
      { status: 409 },
    );
  }
}
