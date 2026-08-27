import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requireRole, requirePermission } from "@/lib/api-guard";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "orders", "view"); } catch (res) { return res as Response; }
  const { id } = await params;
  const [order] = await db
    .select()
    .from(schema.orders)
    .where(eq(schema.orders.id, id));
  if (!order) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json(order);
}

const updateSchema = z.object({
  quantity: z.number().int().positive().optional(),
  status: z
    .enum(["pending", "processing", "completed", "refunded", "cancelled"])
    .optional(),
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

  const [before] = await db
    .select()
    .from(schema.orders)
    .where(eq(schema.orders.id, id));
  if (!before) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const updates: Record<string, unknown> = {};
  if (parsed.data.quantity !== undefined) {
    updates.quantity = parsed.data.quantity;
    updates.total = before.unitPrice * parsed.data.quantity;
  }
  if (parsed.data.status !== undefined) {
    updates.status = parsed.data.status;
  }

  const [updated] = await db
    .update(schema.orders)
    .set(updates)
    .where(eq(schema.orders.id, id))
    .returning();
  if (!updated) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  void recordAudit({
    entity: "order",
    entityId: id,
    action: "update",
    oldValues: snapshot(before),
    newValues: snapshot(updated),
  });
  return NextResponse.json(updated);
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { requireRole(user, "admin"); } catch (res) { return res as Response; }
  const { id } = await params;
  const [deleted] = await db
    .delete(schema.orders)
    .where(eq(schema.orders.id, id))
    .returning();
  if (!deleted) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  void recordAudit({
    entity: "order",
    entityId: id,
    action: "delete",
    oldValues: snapshot(deleted),
    newValues: null,
  });
  return NextResponse.json({ ok: true });
}
