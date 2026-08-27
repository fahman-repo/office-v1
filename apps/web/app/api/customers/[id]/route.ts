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
  try { await requirePermission(user, "customers", "view"); } catch (res) { return res as Response; }
  const { id } = await params;
  const [customer] = await db
    .select()
    .from(schema.customers)
    .where(eq(schema.customers.id, id));
  if (!customer) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json(customer);
}

const updateSchema = z.object({
  name: z.string().min(1).optional(),
  email: z.string().email().optional(),
  company: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  status: z.enum(["active", "inactive", "churned"]).optional(),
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
    .from(schema.customers)
    .where(eq(schema.customers.id, id));
  if (!before) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const [updated] = await db
    .update(schema.customers)
    .set(parsed.data)
    .where(eq(schema.customers.id, id))
    .returning();
  if (!updated) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  void recordAudit({
    entity: "customer",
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
    .delete(schema.customers)
    .where(eq(schema.customers.id, id))
    .returning();
  if (!deleted) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  void recordAudit({
    entity: "customer",
    entityId: id,
    action: "delete",
    oldValues: snapshot(deleted),
    newValues: null,
  });
  return NextResponse.json({ ok: true });
}
