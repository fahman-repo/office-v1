import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import {
  like,
  or,
  eq,
  and,
  sql,
  gte,
  lte,
  asc,
} from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requirePermission } from "@/lib/api-guard";
import { getManagerApproverId } from "@/lib/business-trips";
import {
  CARPOOL_STATUSES,
  CARPOOL_MODES,
  CARPOOL_PURPOSES,
} from "@office/db/schema";

export const dynamic = "force-dynamic";

type CarpoolStatus = (typeof CARPOOL_STATUSES)[number];
const MODE_ENUM = CARPOOL_MODES;
const PURPOSE_ENUM = CARPOOL_PURPOSES;

export async function GET(request: Request) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "carpool_requests", "view"); } catch (res) { return res as Response; }
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") ?? undefined;
  const status = searchParams.get("status") ?? undefined;
  const requesterId = searchParams.get("requesterId") ?? undefined;
  const mode = searchParams.get("mode") ?? undefined;
  const pickupFrom = searchParams.get("pickupFrom") ?? undefined;
  const pickupTo = searchParams.get("pickupTo") ?? undefined;

  const filters = [];
  if (q) {
    filters.push(
      or(
        like(schema.carpoolRequests.pickupLocation, `%${q}%`),
        like(schema.carpoolRequests.dropoffLocation, `%${q}%`),
        like(schema.carpoolRequests.notes, `%${q}%`),
        like(schema.carpoolRequests.customPurpose, `%${q}%`),
      ),
    );
  }
  if (status) {
    filters.push(eq(schema.carpoolRequests.status, status as CarpoolStatus));
  }
  if (requesterId) {
    filters.push(eq(schema.carpoolRequests.requesterId, requesterId));
  }
  if (mode) {
    filters.push(
      eq(schema.carpoolRequests.mode, mode as (typeof MODE_ENUM)[number]),
    );
  }
  if (pickupFrom) {
    filters.push(
      gte(schema.carpoolRequests.pickupAt, new Date(pickupFrom)),
    );
  }
  if (pickupTo) {
    filters.push(
      lte(schema.carpoolRequests.pickupAt, new Date(pickupTo)),
    );
  }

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
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(asc(schema.carpoolRequests.pickupAt));

  return NextResponse.json(rows);
}

const createSchema = z
  .object({
    requesterId: z.string().min(1),
    purpose: z.enum(PURPOSE_ENUM),
    customPurpose: z.string().max(200).optional().nullable(),
    pickupLocation: z.string().min(1).max(300),
    dropoffLocation: z.string().min(1).max(300),
    pickupAt: z.string().min(1).transform((s) => new Date(s)),
    passengerCount: z.number().int().min(1).max(20).default(1),
    mode: z.enum(MODE_ENUM).default("with_driver"),
    fallbackToRideHailing: z.boolean().default(false),
    estimatedRideHailingCost: z.number().nonnegative().optional().nullable(),
    currency: z.string().min(1).max(8).default("IDR"),
    driverLicenseNumber: z.string().max(64).optional().nullable(),
    notes: z.string().max(2000).optional().nullable(),
    submit: z.boolean().optional(),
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
      !data.fallbackToRideHailing ||
      (data.estimatedRideHailingCost != null &&
        data.estimatedRideHailingCost > 0),
    {
      message: "Estimated ride-hailing cost is required when the ride-hailing fallback is enabled.",
      path: ["estimatedRideHailingCost"],
    },
  );

export async function POST(request: Request) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "carpool_requests", "create"); } catch (res) { return res as Response; }
  const body = await request.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const data = parsed.data;

  let status: CarpoolStatus = "draft";
  if (data.submit) {
    const managerId = await getManagerApproverId(data.requesterId);
    if (!managerId) {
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
      .insert(schema.carpoolRequests)
      .values({
        requesterId: data.requesterId,
        purpose: data.purpose,
        customPurpose:
          data.purpose === "other" ? data.customPurpose?.trim() || null : null,
        pickupLocation: data.pickupLocation,
        dropoffLocation: data.dropoffLocation,
        pickupAt: data.pickupAt,
        passengerCount: data.passengerCount,
        mode: data.mode,
        fallbackToRideHailing: data.fallbackToRideHailing,
        estimatedRideHailingCost: data.fallbackToRideHailing
          ? data.estimatedRideHailingCost ?? null
          : null,
        currency: data.currency,
        driverLicenseNumber:
          data.mode === "self_drive" ? data.driverLicenseNumber ?? null : null,
        notes: data.notes ?? null,
        status,
      })
      .returning();
    void recordAudit({
      entity: "carpool_request",
      entityId: created.id,
      action: "create",
      oldValues: null,
      newValues: snapshot(created),
    });
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Insert failed" },
      { status: 409 },
    );
  }
}
