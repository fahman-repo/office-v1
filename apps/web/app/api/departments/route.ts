import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { desc, like, or, and, sql } from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requireRole, requirePermission } from "@/lib/api-guard";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "departments", "view"); } catch (res) { return res as Response; }
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q");

  const filters = [];
  if (q) {
    filters.push(
      or(
        like(schema.departments.name, `%${q}%`),
        like(schema.departments.description, `%${q}%`),
      ),
    );
  }

  const departments = await db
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
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(desc(schema.departments.createdAt));

  return NextResponse.json(departments);
}

const createSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional().nullable(),
  parentId: z.string().optional().nullable(),
  headEmployeeId: z.string().optional().nullable(),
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
      .insert(schema.departments)
      .values(parsed.data)
      .returning();
    void recordAudit({
      entity: "department",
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
