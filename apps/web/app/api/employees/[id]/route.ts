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
  try { await requirePermission(user, "employees", "view"); } catch (res) { return res as Response; }
  const { id } = await params;
  const [employee] = await db
    .select({
      id: schema.employees.id,
      firstName: schema.employees.firstName,
      lastName: schema.employees.lastName,
      email: schema.employees.email,
      phone: schema.employees.phone,
      avatarUrl: schema.employees.avatarUrl,
      employeeNumber: schema.employees.employeeNumber,
      title: schema.employees.title,
      status: schema.employees.status,
      employmentType: schema.employees.employmentType,
      hireDate: schema.employees.hireDate,
      terminationDate: schema.employees.terminationDate,
      salary: schema.employees.salary,
      location: schema.employees.location,
      createdAt: schema.employees.createdAt,
      updatedAt: schema.employees.updatedAt,
      userId: schema.employees.userId,
      departmentId: schema.employees.departmentId,
      departmentName: schema.departments.name,
      roleId: schema.employees.roleId,
      roleName: schema.roles.name,
      roleLevel: schema.roles.level,
      managerId: schema.employees.managerId,
      managerName: sql<string>`(SELECT ${schema.employees.firstName} || ' ' || ${schema.employees.lastName} FROM employees e2 WHERE e2.id = ${schema.employees.managerId})`,
    })
    .from(schema.employees)
    .leftJoin(schema.departments, eq(schema.departments.id, schema.employees.departmentId))
    .leftJoin(schema.roles, eq(schema.roles.id, schema.employees.roleId))
    .where(eq(schema.employees.id, id));
  if (!employee) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json(employee);
}

const updateSchema = z.object({
  firstName: z.string().min(1).optional(),
  lastName: z.string().min(1).optional(),
  email: z.string().email().optional(),
  phone: z.string().optional().nullable(),
  avatarUrl: z.string().url().optional().nullable(),
  title: z.string().min(1).optional(),
  departmentId: z.string().min(1).optional(),
  roleId: z.string().min(1).optional(),
  managerId: z.string().optional().nullable(),
  status: z.enum(["active", "on_leave", "suspended", "terminated"]).optional(),
  employmentType: z.enum(["full_time", "part_time", "contract", "intern"]).optional(),
  hireDate: z.string().optional().transform((s) => (s ? new Date(s) : undefined)),
  terminationDate: z.string().optional().nullable().transform((s) => (s ? new Date(s) : null)),
  salary: z.number().nonnegative().optional().nullable(),
  location: z.string().optional().nullable(),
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
    .from(schema.employees)
    .where(eq(schema.employees.id, id));
  if (!before) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const updates: Record<string, unknown> = { updatedAt: new Date() };
  for (const [key, value] of Object.entries(parsed.data)) {
    if (value !== undefined) {
      updates[key] = value;
    }
  }
  if (parsed.data.status === "terminated" && !parsed.data.terminationDate) {
    updates.terminationDate = new Date();
  }

  try {
    const [updated] = await db
      .update(schema.employees)
      .set(updates)
      .where(eq(schema.employees.id, id))
      .returning();
    if (!updated) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    void recordAudit({
      entity: "employee",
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
  const [before] = await db
    .select()
    .from(schema.employees)
    .where(eq(schema.employees.id, id));
  if (!before) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const [updated] = await db
    .update(schema.employees)
    .set({ status: "terminated", terminationDate: new Date(), updatedAt: new Date() })
    .where(eq(schema.employees.id, id))
    .returning();
  if (!updated) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  void recordAudit({
    entity: "employee",
    entityId: id,
    action: "delete",
    oldValues: snapshot(before),
    newValues: snapshot(updated),
  });
  return NextResponse.json({ ok: true, employee: updated });
}
