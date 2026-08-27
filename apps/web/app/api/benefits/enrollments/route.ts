import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import {
  desc,
  eq,
  and,
  like,
  or,
  sql,
} from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requirePermission } from "@/lib/api-guard";
import { getCurrentUser } from "@/lib/session";
import {
  DEPENDENT_RELATIONSHIPS,
  BENEFIT_ENROLLMENT_STATUSES,
} from "@office/db/schema";

export const dynamic = "force-dynamic";

type BenefitEnrollmentStatus = (typeof BENEFIT_ENROLLMENT_STATUSES)[number];

const dependentInput = z.object({
  fullName: z.string().min(1).max(120),
  relationship: z.enum(DEPENDENT_RELATIONSHIPS),
  dateOfBirth: z
    .string()
    .optional()
    .nullable()
    .transform((v) => (v ? new Date(v) : null)),
  gender: z.string().max(20).optional().nullable(),
  idNumber: z.string().max(80).optional().nullable(),
});

const createSchema = z.object({
  employeeId: z.string().min(1),
  planId: z.string().min(1),
  tierId: z.string().min(1),
  effectiveDate: z
    .string()
    .min(1)
    .transform((s) => new Date(s)),
  endDate: z
    .string()
    .optional()
    .nullable()
    .transform((v) => (v ? new Date(v) : null)),
  notes: z.string().max(2000).optional().nullable(),
  dependents: z.array(dependentInput).max(20).default([]),
});

export async function GET(request: Request) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "benefits_enrollments", "view"); } catch (res) { return res as Response; }
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") ?? undefined;
  const status = searchParams.get("status") ?? undefined;
  const employeeId = searchParams.get("employeeId") ?? undefined;
  const planId = searchParams.get("planId") ?? undefined;

  const filters = [];
  if (status) {
    filters.push(
      eq(schema.benefitEnrollments.status, status as BenefitEnrollmentStatus),
    );
  }
  if (employeeId) {
    filters.push(eq(schema.benefitEnrollments.employeeId, employeeId));
  }
  if (planId) {
    filters.push(eq(schema.benefitEnrollments.planId, planId));
  }
  if (q) {
    filters.push(
      or(
        like(schema.employees.firstName, `%${q}%`),
        like(schema.employees.lastName, `%${q}%`),
        like(schema.employees.email, `%${q}%`),
        like(schema.benefitPlans.name, `%${q}%`),
        like(schema.benefitPlans.code, `%${q}%`),
      ),
    );
  }

  const rows = await db
    .select({
      id: schema.benefitEnrollments.id,
      employeeId: schema.benefitEnrollments.employeeId,
      planId: schema.benefitEnrollments.planId,
      tierId: schema.benefitEnrollments.tierId,
      status: schema.benefitEnrollments.status,
      effectiveDate: schema.benefitEnrollments.effectiveDate,
      endDate: schema.benefitEnrollments.endDate,
      monthlyPremium: schema.benefitEnrollments.monthlyPremium,
      currency: schema.benefitEnrollments.currency,
      notes: schema.benefitEnrollments.notes,
      decidedBy: schema.benefitEnrollments.decidedBy,
      decidedAt: schema.benefitEnrollments.decidedAt,
      decisionNote: schema.benefitEnrollments.decisionNote,
      createdAt: schema.benefitEnrollments.createdAt,
      updatedAt: schema.benefitEnrollments.updatedAt,
      employeeFirstName: schema.employees.firstName,
      employeeLastName: schema.employees.lastName,
      employeeEmail: schema.employees.email,
      planName: schema.benefitPlans.name,
      planCode: schema.benefitPlans.code,
      planCategory: schema.benefitPlans.category,
      tierName: schema.benefitPlanTiers.name,
      dependentCount: sql<number>`(SELECT COUNT(*) FROM ${schema.benefitDependents} WHERE ${schema.benefitDependents.enrollmentId} = ${schema.benefitEnrollments.id})`,
      claimCount: sql<number>`(SELECT COUNT(*) FROM ${schema.benefitClaims} WHERE ${schema.benefitClaims.enrollmentId} = ${schema.benefitEnrollments.id})`,
    })
    .from(schema.benefitEnrollments)
    .leftJoin(
      schema.employees,
      eq(schema.employees.id, schema.benefitEnrollments.employeeId),
    )
    .leftJoin(
      schema.benefitPlans,
      eq(schema.benefitPlans.id, schema.benefitEnrollments.planId),
    )
    .leftJoin(
      schema.benefitPlanTiers,
      eq(schema.benefitPlanTiers.id, schema.benefitEnrollments.tierId),
    )
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(desc(schema.benefitEnrollments.createdAt));

  return NextResponse.json(rows);
}

export async function POST(request: Request) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "benefits_enrollments", "create"); } catch (res) { return res as Response; }
  const body = await request.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const data = parsed.data;

  const actor = await getCurrentUser();
  if (!actor) {
    return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  }

  // Verify plan + tier exist and the tier belongs to the plan.
  const tier = await db
    .select()
    .from(schema.benefitPlanTiers)
    .where(eq(schema.benefitPlanTiers.id, data.tierId))
    .limit(1);
  if (tier.length === 0 || tier[0]!.planId !== data.planId) {
    return NextResponse.json(
      { error: "Selected tier does not belong to the selected plan." },
      { status: 400 },
    );
  }

  // Check for an existing active enrollment on the same plan.
  const existing = await db
    .select({ id: schema.benefitEnrollments.id })
    .from(schema.benefitEnrollments)
    .where(
      and(
        eq(schema.benefitEnrollments.employeeId, data.employeeId),
        eq(schema.benefitEnrollments.planId, data.planId),
        eq(schema.benefitEnrollments.status, "active" as BenefitEnrollmentStatus),
      ),
    )
    .limit(1);
  if (existing.length > 0) {
    return NextResponse.json(
      {
        error:
          "Employee already has an active enrollment on this plan. End the existing enrollment first.",
      },
      { status: 409 },
    );
  }

  // v1: enrollments are HR-confirmed immediately (status=active). If/when we
  // add employee self-service, this is the branch that should yield
  // status="pending" and a requester->manager->hr approval flow.
  try {
    const result = await db.transaction(async (tx) => {
      const [enrollment] = await tx
        .insert(schema.benefitEnrollments)
        .values({
          employeeId: data.employeeId,
          planId: data.planId,
          tierId: data.tierId,
          status: "active",
          effectiveDate: data.effectiveDate,
          endDate: data.endDate ?? null,
          monthlyPremium: tier[0]!.monthlyPremium,
          currency: tier[0]!.currency,
          notes: data.notes ?? null,
          decidedBy: actor.id === "admin" ? null : null,
          decidedAt: new Date(),
          decisionNote: "Enrolled by HR.",
        })
        .returning();

      if (data.dependents.length) {
        await tx.insert(schema.benefitDependents).values(
          data.dependents.map((d) => ({
            enrollmentId: enrollment!.id,
            fullName: d.fullName,
            relationship: d.relationship,
            dateOfBirth: d.dateOfBirth ?? null,
            gender: d.gender ?? null,
            idNumber: d.idNumber ?? null,
          })),
        );
      }
      return enrollment!;
    });

    void recordAudit({
      entity: "benefit_enrollment",
      entityId: result.id,
      action: "create",
      oldValues: null,
      newValues: snapshot(result as Record<string, unknown>),
    });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Insert failed" },
      { status: 409 },
    );
  }
}
