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
  try { await requirePermission(user, "roles", "view"); } catch (res) { return res as Response; }
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q");

  const filters = [];
  if (q) {
    filters.push(
      or(
        like(schema.roles.name, `%${q}%`),
        like(schema.roles.description, `%${q}%`),
      ),
    );
  }

  const roles = await db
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
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(desc(schema.roles.level));

  return NextResponse.json(roles);
}

const createSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional().nullable(),
  level: z.number().int().min(1).max(10).default(1),
  isSystem: z.boolean().default(false),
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
      .insert(schema.roles)
      .values(parsed.data)
      .returning();
    void recordAudit({
      entity: "role",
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
