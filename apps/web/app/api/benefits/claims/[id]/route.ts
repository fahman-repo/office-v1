import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq, and, sql } from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requirePermission } from "@/lib/api-guard";
import { getCurrentUser } from "@/lib/session";
import {
  CLAIM_CATEGORIES,
  CLAIM_STATUSES,
} from "@office/db/schema";
import {
  canHrDecideClaim,
  canManagerDecideClaim,
  canPayClaim,
  isAdmin,
} from "@/lib/benefits/permissions";

export const dynamic = "force-dynamic";

type ClaimStatus = (typeof CLAIM_STATUSES)[number];

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "benefits_claims", "view"); } catch (res) { return res as Response; }
  const { id } = await params;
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
      employeeManagerId: schema.employees.managerId,
      planName: schema.benefitPlans.name,
      planCode: schema.benefitPlans.code,
      planCategory: schema.benefitPlans.category,
      tierName: schema.benefitPlanTiers.name,
      managerName: sql<string | null>`(SELECT e2.first_name || ' ' || e2.last_name FROM employees e2 WHERE e2.id = ${schema.benefitClaims.managerDecisionBy})`,
      hrName: sql<string | null>`(SELECT e3.first_name || ' ' || e3.last_name FROM employees e3 WHERE e3.id = ${schema.benefitClaims.hrDecisionBy})`,
      paidByName: sql<string | null>`(SELECT e4.first_name || ' ' || e4.last_name FROM employees e4 WHERE e4.id = ${schema.benefitClaims.paidBy})`,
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
    .where(eq(schema.benefitClaims.id, id))
    .limit(1);
  if (rows.length === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json(rows[0]);
}

const updateSchema = z.object({
  category: z.enum(CLAIM_CATEGORIES).optional(),
  serviceDate: z
    .string()
    .min(1)
    .transform((s) => new Date(s))
    .optional(),
  providerName: z.string().min(1).max(200).optional(),
  diagnosisCode: z.string().max(40).optional().nullable(),
  description: z.string().max(2000).optional().nullable(),
  amount: z.number().nonnegative().optional(),
  currency: z.string().min(1).max(8).optional(),
});

const patchSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("submit") }),
  z.object({
    action: z.literal("cancel"),
    reason: z.string().min(1).max(500),
  }),
  z.object({
    action: z.literal("decide_manager"),
    decision: z.enum(["approved", "rejected"]),
    comment: z.string().max(2000).optional().nullable(),
  }),
  z.object({
    action: z.literal("decide_hr"),
    decision: z.enum(["approved", "rejected"]),
    comment: z.string().max(2000).optional().nullable(),
  }),
  z.object({
    action: z.literal("pay"),
    paymentReference: z.string().min(1).max(120),
  }),
  updateSchema.extend({ action: z.literal("update") }),
]);

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "benefits_claims", "update"); } catch (res) { return res as Response; }
  const { id } = await params;
  const body = await request.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const existing = await db
    .select()
    .from(schema.benefitClaims)
    .where(eq(schema.benefitClaims.id, id))
    .limit(1);
  if (existing.length === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const claim = existing[0]!;
  const current = claim.status as ClaimStatus;
  const now = new Date();
  const updates: Record<string, unknown> = { updatedAt: now };

  const actor = await getCurrentUser();
  if (!actor) {
    return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  }
  const admin = isAdmin(actor);

  switch (parsed.data.action) {
    case "submit": {
      if (current !== "draft") {
        return NextResponse.json(
          { error: `Cannot submit a claim in status "${current}".` },
          { status: 409 },
        );
      }
      const employeeRow = await db
        .select({ managerId: schema.employees.managerId })
        .from(schema.employees)
        .where(eq(schema.employees.id, claim.employeeId))
        .limit(1);
      if (!employeeRow[0]?.managerId && !admin) {
        return NextResponse.json(
          {
            error:
              "Cannot submit: the requester has no direct manager assigned.",
          },
          { status: 409 },
        );
      }
      updates.status = "pending_manager";
      break;
    }
    case "cancel": {
      if (current === "paid" || current === "rejected" || current === "cancelled") {
        return NextResponse.json(
          { error: `Cannot cancel a claim in status "${current}".` },
          { status: 409 },
        );
      }
      updates.status = "cancelled";
      updates.cancelledAt = now;
      updates.cancellationReason = parsed.data.reason;
      break;
    }
    case "decide_manager": {
      if (current !== "pending_manager") {
        return NextResponse.json(
          {
            error: `Manager decision is only allowed when status is "pending_manager" (current: "${current}").`,
          },
          { status: 409 },
        );
      }
      const requesterManagerId = (
        await db
          .select({ managerId: schema.employees.managerId })
          .from(schema.employees)
          .where(eq(schema.employees.id, claim.employeeId))
          .limit(1)
      )[0]?.managerId ?? null;
      const allowed = canManagerDecideClaim(
        actor,
        claim,
        requesterManagerId,
      );
      if (!allowed) {
        return NextResponse.json(
          {
            error:
              "Only the requester's direct manager (or admin) can decide at the manager stage.",
          },
          { status: 403 },
        );
      }
      const callerId = admin ? requesterManagerId : actor.id;
      updates.managerDecisionBy = callerId;
      updates.managerDecisionAt = now;
      updates.managerComment = parsed.data.comment ?? null;
      updates.status =
        parsed.data.decision === "approved" ? "pending_hr" : "rejected";
      break;
    }
    case "decide_hr": {
      if (current !== "pending_hr") {
        return NextResponse.json(
          {
            error: `HR decision is only allowed when status is "pending_hr" (current: "${current}").`,
          },
          { status: 409 },
        );
      }
      if (!(await canHrDecideClaim(actor, claim))) {
        return NextResponse.json(
          { error: "Only HR approvers (or admin) can decide at the HR stage." },
          { status: 403 },
        );
      }
      const hrId = admin
        ? (
            await db
              .select({ id: schema.employees.id })
              .from(schema.employees)
              .innerJoin(
                schema.roles,
                eq(schema.roles.id, schema.employees.roleId),
              )
              .where(eq(schema.roles.isHr, true))
              .limit(1)
          )[0]?.id ?? actor.id
        : actor.id;
      updates.hrDecisionBy = hrId;
      updates.hrDecisionAt = now;
      updates.hrComment = parsed.data.comment ?? null;
      updates.status = parsed.data.decision === "approved" ? "approved" : "rejected";
      break;
    }
    case "pay": {
      if (current !== "approved") {
        return NextResponse.json(
          {
            error: `Only an approved claim can be paid (current: "${current}").`,
          },
          { status: 409 },
        );
      }
      if (!(await canPayClaim(actor, claim))) {
        return NextResponse.json(
          { error: "Only HR approvers (or admin) can mark a claim as paid." },
          { status: 403 },
        );
      }
      const payerId = admin
        ? (
            await db
              .select({ id: schema.employees.id })
              .from(schema.employees)
              .innerJoin(
                schema.roles,
                eq(schema.roles.id, schema.employees.roleId),
              )
              .where(eq(schema.roles.isHr, true))
              .limit(1)
          )[0]?.id ?? actor.id
        : actor.id;
      updates.paidAt = now;
      updates.paidBy = payerId;
      updates.paymentReference = parsed.data.paymentReference;
      updates.status = "paid";
      break;
    }
    case "update": {
      if (current !== "draft") {
        return NextResponse.json(
          {
            error: `Claim can only be edited while in "draft" status (current: "${current}").`,
          },
          { status: 409 },
        );
      }
      const { action, ...fields } = parsed.data;
      void action;
      Object.assign(updates, fields);
      break;
    }
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [upd] = await tx
        .update(schema.benefitClaims)
        .set(updates)
        .where(
          and(
            eq(schema.benefitClaims.id, id),
            eq(schema.benefitClaims.status, current),
          ),
        )
        .returning();
      return upd ?? null;
    });
    if (!result) {
      return NextResponse.json(
        { error: "Claim status changed before the update could be applied." },
        { status: 409 },
      );
    }
    void recordAudit({
      entity: "benefit_claim",
      entityId: id,
      action: "update",
      oldValues: snapshot(claim as Record<string, unknown>),
      newValues: snapshot(result as Record<string, unknown>),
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
  try { await requirePermission(user, "benefits_claims", "delete"); } catch (res) { return res as Response; }
  const { id } = await params;
  const existing = await db
    .select()
    .from(schema.benefitClaims)
    .where(eq(schema.benefitClaims.id, id))
    .limit(1);
  if (existing.length === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const claim = existing[0]!;
  if (claim.status !== "draft" && claim.status !== "cancelled" && claim.status !== "rejected") {
    return NextResponse.json(
      {
        error: `Cannot delete a claim in status "${claim.status}". Cancel it first.`,
      },
      { status: 409 },
    );
  }
  try {
    await db.delete(schema.benefitClaims).where(eq(schema.benefitClaims.id, id));
    void recordAudit({
      entity: "benefit_claim",
      entityId: id,
      action: "delete",
      oldValues: snapshot(claim as Record<string, unknown>),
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
