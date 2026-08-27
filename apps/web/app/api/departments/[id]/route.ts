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
  try { await requirePermission(user, "departments", "view"); } catch (res) { return res as Response; }
  const { id } = await params;
  const [department] = await db
    .select({
      id: schema.departments.id,
      name: schema.departments.name,
      description: schema.departments.description,
      parentId: schema.departments.parentId,
      headEmployeeId: schema.departments.headEmployeeId,
      createdAt: schema.departments.createdAt,
      updatedAt: schema.departments.updatedAt,
      parentName: sql<string | null>`(SELECT name FROM departments d2 WHERE d2.id = ${schema.departments.parentId})`,
      headName: sql<string | null>`(SELECT e.first_name || ' ' || e.last_name FROM employees e WHERE e.id = ${schema.departments.headEmployeeId})`,
      employeeCount: sql<number>`(SELECT COUNT(*) FROM employees WHERE department_id = ${schema.departments.id})`,
    })
    .from(schema.departments)
    .where(eq(schema.departments.id, id));
  if (!department) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json(department);
}

const updateSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().optional().nullable(),
  parentId: z.string().optional().nullable(),
  headEmployeeId: z.string().optional().nullable(),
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
    .from(schema.departments)
    .where(eq(schema.departments.id, id));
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
      .update(schema.departments)
      .set(updates)
      .where(eq(schema.departments.id, id))
      .returning();
    if (!updated) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    void recordAudit({
      entity: "department",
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
  const [{ count }] = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(schema.employees)
    .where(eq(schema.employees.departmentId, id));
  if (count > 0) {
    return NextResponse.json(
      { error: `Cannot delete: ${count} employees are assigned to this department.` },
      { status: 409 },
    );
  }
  const [deleted] = await db
    .delete(schema.departments)
    .where(eq(schema.departments.id, id))
    .returning();
  if (!deleted) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  void recordAudit({
    entity: "department",
    entityId: id,
    action: "delete",
    oldValues: snapshot(deleted),
    newValues: null,
  });
  return NextResponse.json({ ok: true });
}
