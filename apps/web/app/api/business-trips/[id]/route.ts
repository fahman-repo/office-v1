import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requirePermission } from "@/lib/api-guard";
import { getCurrentUser } from "@/lib/session";
import { getHrApproverId, isHrApprover } from "@/lib/business-trips";
import {
  BUSINESS_TRIP_STATUSES,
  TRANSPORT_TYPES,
  ACCOMMODATION_OPTIONS,
} from "@office/db/schema";

export const dynamic = "force-dynamic";

const TRANSPORT_ENUM = TRANSPORT_TYPES;
const ACCOMMODATION_ENUM = ACCOMMODATION_OPTIONS;

type TripStatus = (typeof BUSINESS_TRIP_STATUSES)[number];

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "business_trips", "view"); } catch (res) { return res as Response; }
  const { id } = await params;
  const rows = await db
    .select({
      id: schema.businessTrips.id,
      employeeId: schema.businessTrips.employeeId,
      destination: schema.businessTrips.destination,
      purpose: schema.businessTrips.purpose,
      startDate: schema.businessTrips.startDate,
      endDate: schema.businessTrips.endDate,
      estimatedBudget: schema.businessTrips.estimatedBudget,
      currency: schema.businessTrips.currency,
      transportType: schema.businessTrips.transportType,
      accommodation: schema.businessTrips.accommodation,
      cashAdvanceRequested: schema.businessTrips.cashAdvanceRequested,
      cashAdvanceAmount: schema.businessTrips.cashAdvanceAmount,
      notes: schema.businessTrips.notes,
      status: schema.businessTrips.status,
      managerDecisionBy: schema.businessTrips.managerDecisionBy,
      managerDecisionAt: schema.businessTrips.managerDecisionAt,
      managerComment: schema.businessTrips.managerComment,
      hrDecisionBy: schema.businessTrips.hrDecisionBy,
      hrDecisionAt: schema.businessTrips.hrDecisionAt,
      hrComment: schema.businessTrips.hrComment,
      cancelledAt: schema.businessTrips.cancelledAt,
      cancellationReason: schema.businessTrips.cancellationReason,
      createdAt: schema.businessTrips.createdAt,
      updatedAt: schema.businessTrips.updatedAt,
      employeeFirstName: schema.employees.firstName,
      employeeLastName: schema.employees.lastName,
      employeeEmail: schema.employees.email,
      employeeManagerId: schema.employees.managerId,
      managerName: sql<string | null>`(SELECT e2.first_name || ' ' || e2.last_name FROM employees e2 WHERE e2.id = ${schema.businessTrips.managerDecisionBy})`,
      hrName: sql<string | null>`(SELECT e3.first_name || ' ' || e3.last_name FROM employees e3 WHERE e3.id = ${schema.businessTrips.hrDecisionBy})`,
    })
    .from(schema.businessTrips)
    .leftJoin(
      schema.employees,
      eq(schema.employees.id, schema.businessTrips.employeeId),
    )
    .where(eq(schema.businessTrips.id, id))
    .limit(1);
  if (rows.length === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json(rows[0]);
}

const updateSchema = z.object({
  destination: z.string().min(1).max(200).optional(),
  purpose: z.string().min(1).max(2000).optional(),
  startDate: z
    .string()
    .min(1)
    .transform((s) => new Date(s))
    .optional(),
  endDate: z
    .string()
    .min(1)
    .transform((s) => new Date(s))
    .optional(),
  estimatedBudget: z.number().nonnegative().optional(),
  currency: z.string().min(1).max(8).optional(),
  transportType: z.enum(TRANSPORT_ENUM).optional(),
  accommodation: z.enum(ACCOMMODATION_ENUM).optional(),
  cashAdvanceRequested: z.boolean().optional(),
  cashAdvanceAmount: z.number().nonnegative().optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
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
  updateSchema.extend({ action: z.literal("update") }),
]);

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "business_trips", "update"); } catch (res) { return res as Response; }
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
    .from(schema.businessTrips)
    .where(eq(schema.businessTrips.id, id))
    .limit(1);
  if (existing.length === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const trip = existing[0]!;
  const current = trip.status as TripStatus;

  const employeeRow = await db
    .select({
      managerId: schema.employees.managerId,
    })
    .from(schema.employees)
    .where(eq(schema.employees.id, trip.employeeId))
    .limit(1);
  const requesterManagerId = employeeRow[0]?.managerId ?? null;

  const now = new Date();
  const updates: Record<string, unknown> = { updatedAt: now };

  switch (parsed.data.action) {
    case "submit": {
      if (current !== "draft") {
        return NextResponse.json(
          { error: `Cannot submit a trip in status "${current}".` },
          { status: 409 },
        );
      }
      if (!requesterManagerId) {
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
      if (current === "approved" || current === "rejected" || current === "cancelled") {
        return NextResponse.json(
          { error: `Cannot cancel a trip in status "${current}".` },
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
      const me = await getCurrentUser();
      if (!me) {
        return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
      }
      // Demo: the hardcoded "admin" user can act on any pending request.
      // In a real auth setup, look up the current user as an employee and
      // compare their id to requesterManagerId.
      const isAdmin = me.id === "admin";
      const callerId = isAdmin ? requesterManagerId : me.id;
      if (!callerId) {
        return NextResponse.json(
          { error: "The requester has no manager assigned." },
          { status: 409 },
        );
      }
      if (!isAdmin && callerId !== requesterManagerId) {
        return NextResponse.json(
          {
            error:
              "Only the requester's direct manager can make the manager decision.",
          },
          { status: 403 },
        );
      }
      updates.managerDecisionBy = callerId;
      updates.managerDecisionAt = now;
      updates.managerComment = parsed.data.comment ?? null;
      updates.status = parsed.data.decision === "approved" ? "pending_hr" : "rejected";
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
      const me = await getCurrentUser();
      if (!me) {
        return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
      }
      const isAdmin = me.id === "admin";
      let hrId: string | null = null;
      if (isAdmin) {
        hrId = await getHrApproverId();
        if (!hrId) {
          return NextResponse.json(
            { error: "No HR approver is configured." },
            { status: 409 },
          );
        }
      } else {
        hrId = me.id;
        if (!(await isHrApprover(hrId))) {
          return NextResponse.json(
            { error: "Only HR approvers can make the HR decision." },
            { status: 403 },
          );
        }
      }
      updates.hrDecisionBy = hrId;
      updates.hrDecisionAt = now;
      updates.hrComment = parsed.data.comment ?? null;
      updates.status = parsed.data.decision === "approved" ? "approved" : "rejected";
      break;
    }
    case "update": {
      if (current !== "draft") {
        return NextResponse.json(
          {
            error: `Trip can only be edited while in "draft" status (current: "${current}").`,
          },
          { status: 409 },
        );
      }
      const { action, ...fields } = parsed.data;
      void action;
      Object.assign(updates, fields);
      if (fields.cashAdvanceRequested === false) {
        updates.cashAdvanceAmount = null;
      } else if (fields.cashAdvanceRequested === true) {
        updates.cashAdvanceAmount = fields.cashAdvanceAmount ?? null;
      }
      break;
    }
  }

  try {
    const [updated] = await db
      .update(schema.businessTrips)
      .set(updates)
      .where(eq(schema.businessTrips.id, id))
      .returning();
    void recordAudit({
      entity: "business_trip",
      entityId: id,
      action: "update",
      oldValues: snapshot(trip),
      newValues: snapshot(updated),
    });
    return NextResponse.json(updated);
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
  try { await requirePermission(user, "business_trips", "update"); } catch (res) { return res as Response; }
  const { id } = await params;
  const existing = await db
    .select()
    .from(schema.businessTrips)
    .where(eq(schema.businessTrips.id, id))
    .limit(1);
  if (existing.length === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const trip = existing[0]!;
  if (trip.status !== "draft" && trip.status !== "cancelled" && trip.status !== "rejected") {
    return NextResponse.json(
      {
        error: `Cannot delete a trip in status "${trip.status}". Cancel it first or wait until a decision is made.`,
      },
      { status: 409 },
    );
  }
  try {
    await db.delete(schema.businessTrips).where(eq(schema.businessTrips.id, id));
    void recordAudit({
      entity: "business_trip",
      entityId: id,
      action: "delete",
      oldValues: snapshot(trip),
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
