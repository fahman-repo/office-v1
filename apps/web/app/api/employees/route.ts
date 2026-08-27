import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { desc, like, or, eq, and, sql } from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requireRole, requirePermission } from "@/lib/api-guard";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "employees", "view"); } catch (res) { return res as Response; }
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q");
  const status = searchParams.get("status");
  const departmentId = searchParams.get("departmentId");
  const roleId = searchParams.get("roleId");

  const filters = [];
  if (q) {
    filters.push(
      or(
        like(schema.employees.firstName, `%${q}%`),
        like(schema.employees.lastName, `%${q}%`),
        like(schema.employees.email, `%${q}%`),
        like(schema.employees.title, `%${q}%`),
        like(schema.employees.employeeNumber, `%${q}%`),
      ),
    );
  }
  if (status) {
    filters.push(
      eq(
        schema.employees.status,
        status as "active" | "onboarding" | "on_leave" | "suspended" | "terminated",
      ),
    );
  }
  if (departmentId) {
    filters.push(eq(schema.employees.departmentId, departmentId));
  }
  if (roleId) {
    filters.push(eq(schema.employees.roleId, roleId));
  }

  const employees = await db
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
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(desc(schema.employees.createdAt));

  return NextResponse.json(employees);
}

const createSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  email: z.string().email(),
  phone: z.string().optional().nullable(),
  avatarUrl: z.string().url().optional().nullable(),
  employeeNumber: z.string().min(1),
  title: z.string().min(1),
  departmentId: z.string().min(1),
  roleId: z.string().min(1),
  managerId: z.string().optional().nullable(),
  status: z
    .enum(["active", "onboarding", "on_leave", "suspended", "terminated"])
    .default("active"),
  employmentType: z.enum(["full_time", "part_time", "contract", "intern"]).default("full_time"),
  hireDate: z.string().min(1).transform((s) => new Date(s)),
  terminationDate: z.string().optional().nullable().transform((s) => (s ? new Date(s) : null)),
  salary: z.number().nonnegative().optional().nullable(),
  location: z.string().optional().nullable(),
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
  try {
    const [created] = await db
      .insert(schema.employees)
      .values(parsed.data)
      .returning();
    void recordAudit({
      entity: "employee",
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
