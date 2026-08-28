import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requirePermission } from "@/lib/api-guard";
import { getCurrentUser } from "@/lib/session";
import { getManagerApproverId } from "@/lib/business-trips";
import { isOpsApprover } from "@/lib/carpool";
import {
  CARPOOL_STATUSES,
  CARPOOL_MODES,
  CARPOOL_PURPOSES,
} from "@office/db/schema";

export const dynamic = "force-dynamic";

const MODE_ENUM = CARPOOL_MODES;
const PURPOSE_ENUM = CARPOOL_PURPOSES;

type CarpoolStatus = (typeof CARPOOL_STATUSES)[number];

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "carpool_requests", "view"); } catch (res) { return res as Response; }
  const { id } = await params;
  const rows = await db
    .select({
      id: schema.carpoolRequests.id,
      requesterId: schema.carpoolRequests.requesterId,
      purpose: schema.carpoolRequests.purpose,
      customPurpose: schema.carpoolRequests.customPurpose,
      pickupLocation: schema.carpoolRequests.pickupLocation,
      dropoffLocation: schema.carpoolRequests.dropoffLocation,
      pickupAt: schema.carpoolRequests.pickupAt,
      passengerCount: schema.carpoolRequests.passengerCount,
      mode: schema.carpoolRequests.mode,
      fallbackToRideHailing: schema.carpoolRequests.fallbackToRideHailing,
      estimatedRideHailingCost: schema.carpoolRequests.estimatedRideHailingCost,
      currency: schema.carpoolRequests.currency,
      driverLicenseNumber: schema.carpoolRequests.driverLicenseNumber,
      notes: schema.carpoolRequests.notes,
      status: schema.carpoolRequests.status,
      assignedCarId: schema.carpoolRequests.assignedCarId,
      assignedDriverId: schema.carpoolRequests.assignedDriverId,
      dispatchedAt: schema.carpoolRequests.dispatchedAt,
      dispatchedById: schema.carpoolRequests.dispatchedById,
      completedAt: schema.carpoolRequests.completedAt,
      actualReturnAt: schema.carpoolRequests.actualReturnAt,
      completionNotes: schema.carpoolRequests.completionNotes,
      managerDecisionBy: schema.carpoolRequests.managerDecisionBy,
      managerDecisionAt: schema.carpoolRequests.managerDecisionAt,
      managerComment: schema.carpoolRequests.managerComment,
      opsDecisionBy: schema.carpoolRequests.opsDecisionBy,
      opsDecisionAt: schema.carpoolRequests.opsDecisionAt,
      opsComment: schema.carpoolRequests.opsComment,
      cancelledAt: schema.carpoolRequests.cancelledAt,
      cancellationReason: schema.carpoolRequests.cancellationReason,
      createdAt: schema.carpoolRequests.createdAt,
      updatedAt: schema.carpoolRequests.updatedAt,
      requesterFirstName: schema.employees.firstName,
      requesterLastName: schema.employees.lastName,
      requesterEmail: schema.employees.email,
      requesterManagerId: schema.employees.managerId,
      managerName: sql<string | null>`(SELECT e2.first_name || ' ' || e2.last_name FROM employees e2 WHERE e2.id = ${schema.carpoolRequests.managerDecisionBy})`,
      opsName: sql<string | null>`(SELECT e3.first_name || ' ' || e3.last_name FROM employees e3 WHERE e3.id = ${schema.carpoolRequests.opsDecisionBy})`,
      assignedCarPlate: sql<string | null>`(SELECT c.plate_number FROM cars c WHERE c.id = ${schema.carpoolRequests.assignedCarId})`,
      assignedCarName: sql<string | null>`(SELECT c.name FROM cars c WHERE c.id = ${schema.carpoolRequests.assignedCarId})`,
      assignedDriverName: sql<string | null>`(SELECT e4.first_name || ' ' || e4.last_name FROM employees e4 WHERE e4.id = ${schema.carpoolRequests.assignedDriverId})`,
    })
    .from(schema.carpoolRequests)
    .leftJoin(
      schema.employees,
      eq(schema.employees.id, schema.carpoolRequests.requesterId),
    )
    .where(eq(schema.carpoolRequests.id, id))
    .limit(1);
  if (rows.length === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json(rows[0]);
}

const updateSchema = z
  .object({
    purpose: z.enum(PURPOSE_ENUM).optional(),
    customPurpose: z.string().max(200).optional().nullable(),
    pickupLocation: z.string().min(1).max(300).optional(),
    dropoffLocation: z.string().min(1).max(300).optional(),
    pickupAt: z
      .string()
      .min(1)
      .transform((s) => new Date(s))
      .optional(),
    passengerCount: z.number().int().min(1).max(20).optional(),
    mode: z.enum(MODE_ENUM).optional(),
    fallbackToRideHailing: z.boolean().optional(),
    estimatedRideHailingCost: z.number().nonnegative().optional().nullable(),
    currency: z.string().min(1).max(8).optional(),
    driverLicenseNumber: z.string().max(64).optional().nullable(),
    notes: z.string().max(2000).optional().nullable(),
  })
  .refine(
    (data) =>
      data.mode !== "self_drive" ||
      (typeof data.driverLicenseNumber === "string" &&
        data.driverLicenseNumber.trim().length > 0),
    {
      message: "Driver license number is required for self-drive requests.",
      path: ["driverLicenseNumber"],
    },
  )
  .refine(
    (data) =>
      data.fallbackToRideHailing !== true ||
      (data.estimatedRideHailingCost != null &&
        data.estimatedRideHailingCost > 0),
    {
      message:
        "Estimated ride-hailing cost is required when the ride-hailing fallback is enabled.",
      path: ["estimatedRideHailingCost"],
    },
  );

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
    action: z.literal("decide_ops"),
    decision: z.enum(["approved", "rejected"]),
    comment: z.string().max(2000).optional().nullable(),
  }),
  z.object({
    action: z.literal("dispatch"),
    assignedCarId: z.string().min(1),
    assignedDriverId: z.string().min(1).optional().nullable(),
    notes: z.string().max(2000).optional().nullable(),
  }),
  z.object({
    action: z.literal("complete"),
    completionNotes: z.string().max(2000).optional().nullable(),
  }),
  updateSchema.extend({ action: z.literal("update") }),
]);

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "carpool_requests", "update"); } catch (res) { return res as Response; }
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
    .from(schema.carpoolRequests)
    .where(eq(schema.carpoolRequests.id, id))
    .limit(1);
  if (existing.length === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const req = existing[0]!;
  const current = req.status as CarpoolStatus;

  const employeeRow = await db
    .select({ managerId: schema.employees.managerId })
    .from(schema.employees)
    .where(eq(schema.employees.id, req.requesterId))
    .limit(1);
  const requesterManagerId = employeeRow[0]?.managerId ?? null;

  const now = new Date();
  const updates: Record<string, unknown> = { updatedAt: now };

  switch (parsed.data.action) {
    case "submit": {
      if (current !== "draft") {
        return NextResponse.json(
          { error: `Cannot submit a request in status "${current}".` },
          { status: 409 },
        );
      }
      const managerId = await getManagerApproverId(req.requesterId);
      if (!managerId) {
        return NextResponse.json(
          {
            error: "Cannot submit: the requester has no direct manager assigned.",
          },
          { status: 409 },
        );
      }
      updates.status = "pending_manager";
      break;
    }
    case "cancel": {
      if (
        current === "dispatched" ||
        current === "completed" ||
        current === "cancelled"
      ) {
        return NextResponse.json(
          { error: `Cannot cancel a request in status "${current}".` },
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
      updates.status = parsed.data.decision === "approved" ? "pending_ops" : "rejected";
      break;
    }
    case "decide_ops": {
      if (current !== "pending_ops") {
        return NextResponse.json(
          {
            error: `Ops decision is only allowed when status is "pending_ops" (current: "${current}").`,
          },
          { status: 409 },
        );
      }
      const me = await getCurrentUser();
      if (!me) {
        return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
      }
      const isAdmin = me.id === "admin";
      let opsId: string | null = null;
      if (isAdmin) {
        opsId = me.id;
      } else {
        opsId = me.id;
        if (!(await isOpsApprover(opsId))) {
          return NextResponse.json(
            { error: "Only Ops approvers can make the Ops decision." },
            { status: 403 },
          );
        }
      }
      updates.opsDecisionBy = opsId;
      updates.opsDecisionAt = now;
      updates.opsComment = parsed.data.comment ?? null;
      updates.status = parsed.data.decision === "approved" ? "approved" : "rejected";
      break;
    }
    case "dispatch": {
      if (current !== "approved") {
        return NextResponse.json(
          {
            error: `Dispatch is only allowed when status is "approved" (current: "${current}").`,
          },
          { status: 409 },
        );
      }
      if (req.mode === "self_drive" && parsed.data.assignedDriverId) {
        return NextResponse.json(
          {
            error:
              "Self-drive requests should not have a driver assigned. Leave the driver unassigned.",
          },
          { status: 409 },
        );
      }
      if (req.mode !== "self_drive" && !parsed.data.assignedDriverId) {
        return NextResponse.json(
          {
            error: "An office driver must be assigned for this request.",
          },
          { status: 409 },
        );
      }
      const carCheck = await db
        .select({ id: schema.cars.id, status: schema.cars.status })
        .from(schema.cars)
        .where(eq(schema.cars.id, parsed.data.assignedCarId))
        .limit(1);
      if (carCheck.length === 0) {
        return NextResponse.json({ error: "Car not found" }, { status: 404 });
      }
      if (carCheck[0]!.status === "retired") {
        return NextResponse.json(
          { error: "Cannot dispatch a retired car." },
          { status: 409 },
        );
      }
      if (parsed.data.assignedDriverId) {
        const driverCheck = await db
          .select({
            id: schema.employees.id,
            isDriver: schema.employees.isDriver,
            status: schema.employees.status,
          })
          .from(schema.employees)
          .where(eq(schema.employees.id, parsed.data.assignedDriverId))
          .limit(1);
        if (driverCheck.length === 0) {
          return NextResponse.json({ error: "Driver not found" }, { status: 404 });
        }
        if (!driverCheck[0]!.isDriver) {
          return NextResponse.json(
            { error: "Selected employee is not flagged as a driver." },
            { status: 409 },
          );
        }
      }
      const me = await getCurrentUser();
      updates.assignedCarId = parsed.data.assignedCarId;
      updates.assignedDriverId = parsed.data.assignedDriverId ?? null;
      updates.dispatchedAt = now;
      updates.dispatchedById = me?.id ?? null;
      if (parsed.data.notes) updates.notes = parsed.data.notes;
      updates.status = "dispatched";
      break;
    }
    case "complete": {
      if (current !== "dispatched") {
        return NextResponse.json(
          {
            error: `Completion is only allowed when status is "dispatched" (current: "${current}").`,
          },
          { status: 409 },
        );
      }
      updates.completedAt = now;
      updates.actualReturnAt = now;
      updates.completionNotes = parsed.data.completionNotes ?? null;
      updates.status = "completed";
      break;
    }
    case "update": {
      if (current !== "draft") {
        return NextResponse.json(
          {
            error: `Request can only be edited while in "draft" status (current: "${current}").`,
          },
          { status: 409 },
        );
      }
      const { action, ...fields } = parsed.data;
      void action;
      Object.assign(updates, fields);
      if (fields.fallbackToRideHailing === false) {
        updates.estimatedRideHailingCost = null;
      } else if (fields.fallbackToRideHailing === true) {
        updates.estimatedRideHailingCost = fields.estimatedRideHailingCost ?? null;
      }
      if (fields.mode && fields.mode !== "self_drive") {
        updates.driverLicenseNumber = null;
      }
      if (fields.purpose && fields.purpose !== "other") {
        updates.customPurpose = null;
      }
      break;
    }
  }

  try {
    const [updated] = await db
      .update(schema.carpoolRequests)
      .set(updates)
      .where(eq(schema.carpoolRequests.id, id))
      .returning();
    void recordAudit({
      entity: "carpool_request",
      entityId: id,
      action: "update",
      oldValues: snapshot(req),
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
  try { await requirePermission(user, "carpool_requests", "delete"); } catch (res) { return res as Response; }
  const { id } = await params;
  const existing = await db
    .select()
    .from(schema.carpoolRequests)
    .where(eq(schema.carpoolRequests.id, id))
    .limit(1);
  if (existing.length === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const req = existing[0]!;
  if (
    req.status !== "draft" &&
    req.status !== "cancelled" &&
    req.status !== "rejected"
  ) {
    return NextResponse.json(
      {
        error: `Cannot delete a request in status "${req.status}". Cancel it first or wait until a decision is made.`,
      },
      { status: 409 },
    );
  }
  try {
    await db
      .delete(schema.carpoolRequests)
      .where(eq(schema.carpoolRequests.id, id));
    void recordAudit({
      entity: "carpool_request",
      entityId: id,
      action: "delete",
      oldValues: snapshot(req),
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
