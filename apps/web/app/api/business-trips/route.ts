import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import {
  desc,
  like,
  or,
  eq,
  and,
  sql,
  gte,
  lte,
} from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requirePermission } from "@/lib/api-guard";
import {
  getManagerApproverId,
} from "@/lib/business-trips";
import {
  BUSINESS_TRIP_STATUSES,
  TRANSPORT_TYPES,
  ACCOMMODATION_OPTIONS,
} from "@office/db/schema";

export const dynamic = "force-dynamic";

type TripStatus = (typeof BUSINESS_TRIP_STATUSES)[number];
const TRANSPORT_ENUM = TRANSPORT_TYPES;
const ACCOMMODATION_ENUM = ACCOMMODATION_OPTIONS;

export async function GET(request: Request) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "business_trips", "view"); } catch (res) { return res as Response; }
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") ?? undefined;
  const status = searchParams.get("status") ?? undefined;
  const employeeId = searchParams.get("employeeId") ?? undefined;
  const startDateFrom = searchParams.get("startDateFrom") ?? undefined;
  const startDateTo = searchParams.get("startDateTo") ?? undefined;

  const filters = [];
  if (q) {
    filters.push(
      or(
        like(schema.businessTrips.destination, `%${q}%`),
        like(schema.businessTrips.purpose, `%${q}%`),
        like(schema.businessTrips.notes, `%${q}%`),
      ),
    );
  }
  if (status) {
    filters.push(eq(schema.businessTrips.status, status as TripStatus));
  }
  if (employeeId) {
    filters.push(eq(schema.businessTrips.employeeId, employeeId));
  }
  if (startDateFrom) {
    filters.push(
      gte(schema.businessTrips.startDate, new Date(startDateFrom)),
    );
  }
  if (startDateTo) {
    filters.push(lte(schema.businessTrips.startDate, new Date(startDateTo)));
  }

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
      managerName: sql<string | null>`(SELECT e2.first_name || ' ' || e2.last_name FROM employees e2 WHERE e2.id = ${schema.businessTrips.managerDecisionBy})`,
      hrName: sql<string | null>`(SELECT e3.first_name || ' ' || e3.last_name FROM employees e3 WHERE e3.id = ${schema.businessTrips.hrDecisionBy})`,
    })
    .from(schema.businessTrips)
    .leftJoin(
      schema.employees,
      eq(schema.employees.id, schema.businessTrips.employeeId),
    )
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(desc(schema.businessTrips.createdAt));

  return NextResponse.json(rows);
}

const createSchema = z
  .object({
    employeeId: z.string().min(1),
    destination: z.string().min(1).max(200),
    purpose: z.string().min(1).max(2000),
    startDate: z.string().min(1).transform((s) => new Date(s)),
    endDate: z.string().min(1).transform((s) => new Date(s)),
    estimatedBudget: z.number().nonnegative(),
    currency: z.string().min(1).max(8).default("IDR"),
    transportType: z.enum(TRANSPORT_ENUM),
    accommodation: z.enum(ACCOMMODATION_ENUM),
    cashAdvanceRequested: z.boolean().default(false),
    cashAdvanceAmount: z.number().nonnegative().optional().nullable(),
    notes: z.string().max(2000).optional().nullable(),
    submit: z.boolean().optional(),
  })
  .refine(
    (data) =>
      !data.cashAdvanceRequested ||
      (data.cashAdvanceAmount != null && data.cashAdvanceAmount > 0),
    {
      message: "Cash advance amount is required when cash advance is requested.",
      path: ["cashAdvanceAmount"],
    },
  );

export async function POST(request: Request) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "business_trips", "create"); } catch (res) { return res as Response; }
  const body = await request.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const data = parsed.data;

  let status: TripStatus = "draft";
  if (data.submit) {
    const managerId = await getManagerApproverId(data.employeeId);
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
      .insert(schema.businessTrips)
      .values({
        employeeId: data.employeeId,
        destination: data.destination,
        purpose: data.purpose,
        startDate: data.startDate,
        endDate: data.endDate,
        estimatedBudget: data.estimatedBudget,
        currency: data.currency,
        transportType: data.transportType,
        accommodation: data.accommodation,
        cashAdvanceRequested: data.cashAdvanceRequested,
        cashAdvanceAmount: data.cashAdvanceRequested ? data.cashAdvanceAmount ?? null : null,
        notes: data.notes ?? null,
        status,
      })
      .returning();
    void recordAudit({
      entity: "business_trip",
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
