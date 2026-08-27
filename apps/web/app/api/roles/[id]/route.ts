import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq, sql } from "drizzle-orm";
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
  try { await requirePermission(user, "roles", "view"); } catch (res) { return res as Response; }
  const { id } = await params;
  const [role] = await db
    .select({
      id: schema.roles.id,
      name: schema.roles.name,
      description: schema.roles.description,
      level: schema.roles.level,
      isSystem: schema.roles.isSystem,
      createdAt: schema.roles.createdAt,
      updatedAt: schema.roles.updatedAt,
      employeeCount: sql<number>`(SELECT COUNT(*) FROM employees WHERE role_id = ${schema.roles.id})`,
    })
    .from(schema.roles)
    .where(eq(schema.roles.id, id));
  if (!role) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json(role);
}

const updateSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().optional().nullable(),
  level: z.number().int().min(1).max(10).optional(),
  isSystem: z.boolean().optional(),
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
    .from(schema.roles)
    .where(eq(schema.roles.id, id));
  if (!before) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const updates: Record<string, unknown> = { updatedAt: new Date() };
  for (const [key, value] of Object.entries(parsed.data)) {
    if (value !== undefined) {
      updates[key] = value;
    }
  }

  try {
    const [updated] = await db
      .update(schema.roles)
      .set(updates)
      .where(eq(schema.roles.id, id))
      .returning();
    if (!updated) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    void recordAudit({
      entity: "role",
      entityId: id,
      action: "update",
      oldValues: snapshot(before),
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
  const [role] = await db
    .select()
    .from(schema.roles)
    .where(eq(schema.roles.id, id));
  if (!role) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (role.isSystem) {
    return NextResponse.json(
      { error: "Cannot delete a system role." },
      { status: 403 },
    );
  }
  const [{ count }] = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(schema.employees)
    .where(eq(schema.employees.roleId, id));
  if (count > 0) {
    return NextResponse.json(
      { error: `Cannot delete: ${count} employees have this role.` },
      { status: 409 },
    );
  }
  const [deleted] = await db
    .delete(schema.roles)
    .where(eq(schema.roles.id, id))
    .returning();
  if (!deleted) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  void recordAudit({
    entity: "role",
    entityId: id,
    action: "delete",
    oldValues: snapshot(deleted),
    newValues: null,
  });
  return NextResponse.json({ ok: true });
}
