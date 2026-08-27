import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq, asc, and } from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requirePermission } from "@/lib/api-guard";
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

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "benefits_enrollments", "view"); } catch (res) { return res as Response; }
  const { id } = await params;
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
    .where(eq(schema.benefitEnrollments.id, id))
    .limit(1);
  if (rows.length === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const dependents = await db
    .select()
    .from(schema.benefitDependents)
    .where(eq(schema.benefitDependents.enrollmentId, id))
    .orderBy(asc(schema.benefitDependents.createdAt));
  const claims = await db
    .select({
      id: schema.benefitClaims.id,
      category: schema.benefitClaims.category,
      serviceDate: schema.benefitClaims.serviceDate,
      amount: schema.benefitClaims.amount,
      currency: schema.benefitClaims.currency,
      status: schema.benefitClaims.status,
    })
    .from(schema.benefitClaims)
    .where(eq(schema.benefitClaims.enrollmentId, id))
    .orderBy(asc(schema.benefitClaims.serviceDate));
  return NextResponse.json({
    enrollment: rows[0],
    dependents,
    claims,
  });
}

const patchSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("cancel"),
    reason: z.string().min(1).max(500),
  }),
  z.object({
    action: z.literal("end"),
    endDate: z
      .string()
      .min(1)
      .transform((s) => new Date(s)),
  }),
  z.object({
    action: z.literal("update"),
    notes: z.string().max(2000).optional().nullable(),
    endDate: z
      .string()
      .optional()
      .nullable()
      .transform((v) => (v ? new Date(v) : null)),
  }),
  z.object({
    action: z.literal("set_dependents"),
    dependents: z.array(dependentInput).max(20),
  }),
]);

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "benefits_enrollments", "update"); } catch (res) { return res as Response; }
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
    .from(schema.benefitEnrollments)
    .where(eq(schema.benefitEnrollments.id, id))
    .limit(1);
  if (existing.length === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const enrollment = existing[0]!;
  const current = enrollment.status as BenefitEnrollmentStatus;
  const now = new Date();
  const updates: Record<string, unknown> = { updatedAt: now };

  switch (parsed.data.action) {
    case "cancel": {
      if (current === "cancelled" || current === "ended") {
        return NextResponse.json(
          { error: `Cannot cancel an enrollment in status "${current}".` },
          { status: 409 },
        );
      }
      updates.status = "cancelled";
      updates.endDate = now;
      updates.decisionNote = `Cancelled: ${parsed.data.reason}`;
      break;
    }
    case "end": {
      if (current !== "active") {
        return NextResponse.json(
          { error: `Cannot end an enrollment in status "${current}".` },
          { status: 409 },
        );
      }
      if (parsed.data.endDate.getTime() < enrollment.effectiveDate.getTime()) {
        return NextResponse.json(
          { error: "endDate must be on or after the effective date." },
          { status: 400 },
        );
      }
      updates.status = "ended";
      updates.endDate = parsed.data.endDate;
      break;
    }
    case "update": {
      if (current === "cancelled") {
        return NextResponse.json(
          { error: "Cannot edit a cancelled enrollment." },
          { status: 409 },
        );
      }
      if (parsed.data.notes !== undefined) updates.notes = parsed.data.notes;
      if (parsed.data.endDate !== undefined) updates.endDate = parsed.data.endDate;
      break;
    }
    case "set_dependents": {
      // dependents are not on the enrollment row; we replace all dependents
      // atomically in a transaction below.
      const incomingDependents = parsed.data.dependents;
      try {
        const result = await db.transaction(async (tx) => {
          await tx
            .delete(schema.benefitDependents)
            .where(eq(schema.benefitDependents.enrollmentId, id));
          if (incomingDependents.length) {
            await tx.insert(schema.benefitDependents).values(
              incomingDependents.map((d) => ({
                enrollmentId: id,
                fullName: d.fullName,
                relationship: d.relationship,
                dateOfBirth: d.dateOfBirth ?? null,
                gender: d.gender ?? null,
                idNumber: d.idNumber ?? null,
              })),
            );
          }
          const [updated] = await tx
            .update(schema.benefitEnrollments)
            .set({ updatedAt: now })
            .where(eq(schema.benefitEnrollments.id, id))
            .returning();
          return updated!;
        });
        void recordAudit({
          entity: "benefit_enrollment",
          entityId: id,
          action: "update",
          oldValues: snapshot(enrollment as Record<string, unknown>),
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
  }

  // For actions that don't touch dependents, perform a guarded update.
  try {
    const result = await db.transaction(async (tx) => {
      const [upd] = await tx
        .update(schema.benefitEnrollments)
        .set(updates)
        .where(
          and(
            eq(schema.benefitEnrollments.id, id),
            eq(schema.benefitEnrollments.status, current),
          ),
        )
        .returning();
      if (!upd) return null;
      return upd;
    });
    if (!result) {
      return NextResponse.json(
        { error: "Enrollment status changed before the update could be applied." },
        { status: 409 },
      );
    }
    void recordAudit({
      entity: "benefit_enrollment",
      entityId: id,
      action: "update",
      oldValues: snapshot(enrollment as Record<string, unknown>),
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
  try { await requirePermission(user, "benefits_enrollments", "delete"); } catch (res) { return res as Response; }
  const { id } = await params;
  const existing = await db
    .select()
    .from(schema.benefitEnrollments)
    .where(eq(schema.benefitEnrollments.id, id))
    .limit(1);
  if (existing.length === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const enrollment = existing[0]!;
  if (enrollment.status === "active") {
    return NextResponse.json(
      {
        error: "Cannot delete an active enrollment. End or cancel it first.",
      },
      { status: 409 },
    );
  }
  try {
    await db
      .delete(schema.benefitEnrollments)
      .where(eq(schema.benefitEnrollments.id, id));
    void recordAudit({
      entity: "benefit_enrollment",
      entityId: id,
      action: "delete",
      oldValues: snapshot(enrollment as Record<string, unknown>),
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
