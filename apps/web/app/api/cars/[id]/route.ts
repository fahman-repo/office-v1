import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requireRole, requirePermission } from "@/lib/api-guard";
import { CAR_STATUSES, CAR_FUEL_TYPES } from "@office/db/schema";

export const dynamic = "force-dynamic";

const STATUS_ENUM = CAR_STATUSES;
const FUEL_ENUM = CAR_FUEL_TYPES;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "cars", "view"); } catch (res) { return res as Response; }
  const { id } = await params;
  const rows = await db
    .select()
    .from(schema.cars)
    .where(eq(schema.cars.id, id))
    .limit(1);
  if (rows.length === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json(rows[0]);
}

const updateSchema = z.object({
  plateNumber: z.string().min(1).max(32).optional(),
  name: z.string().min(1).max(200).optional(),
  make: z.string().max(100).optional().nullable(),
  model: z.string().max(100).optional().nullable(),
  year: z.number().int().min(1900).max(2100).optional().nullable(),
  capacity: z.number().int().min(1).max(50).optional(),
  fuelType: z.enum(FUEL_ENUM).optional(),
  status: z.enum(STATUS_ENUM).optional(),
  notes: z.string().max(2000).optional().nullable(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { requireRole(user, "admin"); } catch (res) { return res as Response; }
  const { id } = await params;
  const body = await request.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const existing = await db
    .select()
    .from(schema.cars)
    .where(eq(schema.cars.id, id))
    .limit(1);
  if (existing.length === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const car = existing[0]!;
  const updates: Record<string, unknown> = { updatedAt: new Date() };
  for (const [k, v] of Object.entries(parsed.data)) {
    if (v !== undefined) updates[k] = v;
  }
  try {
    const [updated] = await db
      .update(schema.cars)
      .set(updates)
      .where(eq(schema.cars.id, id))
      .returning();
    void recordAudit({
      entity: "car",
      entityId: id,
      action: "update",
      oldValues: snapshot(car),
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
  try { requireRole(user, "admin"); } catch (res) { return res as Response; }
  const { id } = await params;
  const existing = await db
    .select()
    .from(schema.cars)
    .where(eq(schema.cars.id, id))
    .limit(1);
  if (existing.length === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const car = existing[0]!;
  const ref = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(schema.carpoolRequests)
    .where(eq(schema.carpoolRequests.assignedCarId, id));
  const refCount = Number(ref[0]?.count ?? 0);
  if (refCount > 0) {
    return NextResponse.json(
      {
        error: `Cannot delete a car referenced by ${refCount} carpool request(s). Retire it instead.`,
      },
      { status: 409 },
    );
  }
  try {
    await db.delete(schema.cars).where(eq(schema.cars.id, id));
    void recordAudit({
      entity: "car",
      entityId: id,
      action: "delete",
      oldValues: snapshot(car),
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
