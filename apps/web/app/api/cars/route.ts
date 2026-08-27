import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { asc, eq, and } from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requireRole, requirePermission } from "@/lib/api-guard";
import { CAR_STATUSES, CAR_FUEL_TYPES } from "@office/db/schema";

export const dynamic = "force-dynamic";

const STATUS_ENUM = CAR_STATUSES;
const FUEL_ENUM = CAR_FUEL_TYPES;

export async function GET(request: Request) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "cars", "view"); } catch (res) { return res as Response; }
  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");

  const filters = [];
  if (status) {
    filters.push(eq(schema.cars.status, status as (typeof STATUS_ENUM)[number]));
  }

  const rows = await db
    .select()
    .from(schema.cars)
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(asc(schema.cars.plateNumber));
  return NextResponse.json(rows);
}

const createSchema = z.object({
  plateNumber: z.string().min(1).max(32),
  name: z.string().min(1).max(200),
  make: z.string().max(100).optional().nullable(),
  model: z.string().max(100).optional().nullable(),
  year: z.number().int().min(1900).max(2100).optional().nullable(),
  capacity: z.number().int().min(1).max(50).default(4),
  fuelType: z.enum(FUEL_ENUM).default("gasoline"),
  status: z.enum(STATUS_ENUM).default("available"),
  notes: z.string().max(2000).optional().nullable(),
});

export async function POST(request: Request) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { requireRole(user, "admin"); } catch (res) { return res as Response; }
  const body = await request.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const data = parsed.data;
  try {
    const [created] = await db
      .insert(schema.cars)
      .values({
        plateNumber: data.plateNumber,
        name: data.name,
        make: data.make ?? null,
        model: data.model ?? null,
        year: data.year ?? null,
        capacity: data.capacity,
        fuelType: data.fuelType,
        status: data.status,
        notes: data.notes ?? null,
      })
      .returning();
    void recordAudit({
      entity: "car",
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
