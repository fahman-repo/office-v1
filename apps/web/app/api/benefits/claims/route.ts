import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import {
  desc,
  eq,
  and,
  like,
  or,
  sql,
  inArray,
} from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requirePermission } from "@/lib/api-guard";
import { getCurrentUser } from "@/lib/session";
import {
  CLAIM_CATEGORIES,
  CLAIM_STATUSES,
} from "@office/db/schema";
import { isAdmin } from "@/lib/benefits/permissions";

export const dynamic = "force-dynamic";

type ClaimStatus = (typeof CLAIM_STATUSES)[number];

const createSchema = z.object({
  enrollmentId: z.string().min(1),
  employeeId: z.string().min(1),
  category: z.enum(CLAIM_CATEGORIES).default("medical"),
  serviceDate: z
    .string()
    .min(1)
    .transform((s) => new Date(s)),
  providerName: z.string().min(1).max(200),
  diagnosisCode: z.string().max(40).optional().nullable(),
  description: z.string().max(2000).optional().nullable(),
  amount: z.number().nonnegative(),
  currency: z.string().min(1).max(8).default("IDR"),
  submit: z.boolean().default(false),
});

export async function GET(request: Request) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "benefits_claims", "view"); } catch (res) { return res as Response; }
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") ?? undefined;
  const status = searchParams.get("status") ?? undefined;
  const employeeId = searchParams.get("employeeId") ?? undefined;
  const category = searchParams.get("category") ?? undefined;
  const scope = searchParams.get("scope") ?? undefined; // 'mine' | 'manager' | 'hr' | 'all'

  const filters = [];
  if (status) {
    filters.push(eq(schema.benefitClaims.status, status as ClaimStatus));
  }
  if (employeeId) {
    filters.push(eq(schema.benefitClaims.employeeId, employeeId));
  }
  if (category) {
    filters.push(eq(schema.benefitClaims.category, category as (typeof CLAIM_CATEGORIES)[number]));
  }
  if (q) {
    filters.push(
      or(
        like(schema.benefitClaims.providerName, `%${q}%`),
        like(schema.benefitClaims.description, `%${q}%`),
        like(schema.benefitClaims.diagnosisCode, `%${q}%`),
        like(schema.employees.firstName, `%${q}%`),
        like(schema.employees.lastName, `%${q}%`),
      ),
    );
  }

  const actor = await getCurrentUser();
  const admin = isAdmin(actor);

  if (scope === "manager" && !admin) {
    // restrict to direct reports of the actor
    const reports = await db
      .select({ id: schema.employees.id })
      .from(schema.employees)
      .where(eq(schema.employees.managerId, actor?.id ?? ""));
    const reportIds = reports.map((r) => r.id);
    if (reportIds.length === 0) {
      return NextResponse.json([]);
    }
    filters.push(inArray(schema.benefitClaims.employeeId, reportIds));
  } else if (scope === "mine" && actor) {
    filters.push(eq(schema.benefitClaims.employeeId, actor.id));
  }

  const rows = await db
    .select({
      id: schema.benefitClaims.id,
      enrollmentId: schema.benefitClaims.enrollmentId,
      employeeId: schema.benefitClaims.employeeId,
      category: schema.benefitClaims.category,
      serviceDate: schema.benefitClaims.serviceDate,
      providerName: schema.benefitClaims.providerName,
      diagnosisCode: schema.benefitClaims.diagnosisCode,
      description: schema.benefitClaims.description,
      amount: schema.benefitClaims.amount,
      currency: schema.benefitClaims.currency,
      status: schema.benefitClaims.status,
      managerDecisionBy: schema.benefitClaims.managerDecisionBy,
      managerDecisionAt: schema.benefitClaims.managerDecisionAt,
      managerComment: schema.benefitClaims.managerComment,
      hrDecisionBy: schema.benefitClaims.hrDecisionBy,
      hrDecisionAt: schema.benefitClaims.hrDecisionAt,
      hrComment: schema.benefitClaims.hrComment,
      paidAt: schema.benefitClaims.paidAt,
      paidBy: schema.benefitClaims.paidBy,
      paymentReference: schema.benefitClaims.paymentReference,
      cancelledAt: schema.benefitClaims.cancelledAt,
      cancellationReason: schema.benefitClaims.cancellationReason,
      createdAt: schema.benefitClaims.createdAt,
      updatedAt: schema.benefitClaims.updatedAt,
      employeeFirstName: schema.employees.firstName,
      employeeLastName: schema.employees.lastName,
      employeeEmail: schema.employees.email,
      planName: schema.benefitPlans.name,
      planCode: schema.benefitPlans.code,
      tierName: schema.benefitPlanTiers.name,
      managerName: sql<string | null>`(SELECT e2.first_name || ' ' || e2.last_name FROM employees e2 WHERE e2.id = ${schema.benefitClaims.managerDecisionBy})`,
      hrName: sql<string | null>`(SELECT e3.first_name || ' ' || e3.last_name FROM employees e3 WHERE e3.id = ${schema.benefitClaims.hrDecisionBy})`,
    })
    .from(schema.benefitClaims)
    .leftJoin(
      schema.employees,
      eq(schema.employees.id, schema.benefitClaims.employeeId),
    )
    .leftJoin(
      schema.benefitEnrollments,
      eq(schema.benefitEnrollments.id, schema.benefitClaims.enrollmentId),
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
    .orderBy(desc(schema.benefitClaims.createdAt));

  return NextResponse.json(rows);
}

export async function POST(request: Request) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "benefits_claims", "create"); } catch (res) { return res as Response; }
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

  // Verify the enrollment exists, belongs to the employee, and is active.
  const enrollment = await db
    .select()
    .from(schema.benefitEnrollments)
    .where(eq(schema.benefitEnrollments.id, data.enrollmentId))
    .limit(1);
  if (enrollment.length === 0) {
    return NextResponse.json(
      { error: "Enrollment not found." },
      { status: 404 },
    );
  }
  if (enrollment[0]!.employeeId !== data.employeeId) {
    return NextResponse.json(
      { error: "Enrollment does not belong to the specified employee." },
      { status: 400 },
    );
  }
  if (enrollment[0]!.status !== "active") {
    return NextResponse.json(
      { error: "Cannot file a claim against a non-active enrollment." },
      { status: 409 },
    );
  }

  // Resolve initial status: 'pending_manager' if submit=true, else 'draft'.
  let status: ClaimStatus = "draft";
  if (data.submit) {
    const employeeRow = await db
      .select({ managerId: schema.employees.managerId })
      .from(schema.employees)
      .where(eq(schema.employees.id, data.employeeId))
      .limit(1);
    if (!employeeRow[0]?.managerId && !isAdmin(actor)) {
      return NextResponse.json(
        {
          error:
            "Cannot submit: the requester has no direct manager assigned. Ask HR to set a manager first.",
        },
        { status: 409 },
      );
    }
    status = "pending_manager";
  }

  try {
    const [created] = await db
      .insert(schema.benefitClaims)
      .values({
        enrollmentId: data.enrollmentId,
        employeeId: data.employeeId,
        category: data.category,
        serviceDate: data.serviceDate,
        providerName: data.providerName,
        diagnosisCode: data.diagnosisCode ?? null,
        description: data.description ?? null,
        amount: data.amount,
        currency: data.currency,
        status,
      })
      .returning();
    void recordAudit({
      entity: "benefit_claim",
      entityId: created!.id,
      action: "create",
      oldValues: null,
      newValues: snapshot(created as Record<string, unknown>),
    });
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Insert failed" },
      { status: 409 },
    );
  }
}
