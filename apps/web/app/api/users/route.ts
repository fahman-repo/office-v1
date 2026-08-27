import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { desc, eq, like, or, and, isNotNull, sql } from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requireRole, requirePermission } from "@/lib/api-guard";
import { hashPassword } from "@/lib/password";

export const dynamic = "force-dynamic";

const userSelect = {
  id: schema.users.id,
  name: schema.users.name,
  email: schema.users.email,
  role: schema.users.role,
  permissionRoleId: schema.users.permissionRoleId,
  permissionRoleName: schema.permissionRoles.name,
  mustResetPassword: schema.users.mustResetPassword,
  emailVerified: schema.users.emailVerified,
  lastLoginAt: schema.users.lastLoginAt,
  failedLoginCount: schema.users.failedLoginCount,
  lockedUntil: schema.users.lockedUntil,
  createdAt: schema.users.createdAt,
};

export async function GET(request: Request) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "users", "view"); } catch (res) { return res as Response; }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q");
  const role = searchParams.get("role");
  const permissionRoleId = searchParams.get("permissionRoleId");
  const locked = searchParams.get("locked");

  const filters = [];
  if (q) {
    filters.push(
      or(
        like(schema.users.name, `%${q}%`),
        like(schema.users.email, `%${q}%`),
      ),
    );
  }
  if (role && ["admin", "member", "viewer"].includes(role)) {
    filters.push(eq(schema.users.role, role as "admin" | "member" | "viewer"));
  }
  if (permissionRoleId) {
    filters.push(eq(schema.users.permissionRoleId, permissionRoleId));
  }
  if (locked === "true") {
    filters.push(
      and(
        isNotNull(schema.users.lockedUntil),
        sql`${schema.users.lockedUntil} > unixepoch()`,
      ),
    );
  }

  const users = await db
    .select(userSelect)
    .from(schema.users)
    .leftJoin(
      schema.permissionRoles,
      eq(schema.permissionRoles.id, schema.users.permissionRoleId),
    )
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(desc(schema.users.createdAt));

  return NextResponse.json(users);
}

const createSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  role: z.enum(["admin", "member", "viewer"]).default("member"),
  permissionRoleId: z.string().optional().nullable(),
  temporaryPassword: z.string().min(8),
  mustResetPassword: z.boolean().default(true),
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
  const passwordHash = await hashPassword(data.temporaryPassword);

  try {
    const [created] = await db
      .insert(schema.users)
      .values({
        name: data.name,
        email: data.email,
        role: data.role,
        permissionRoleId: data.permissionRoleId ?? null,
        passwordHash,
        mustResetPassword: data.mustResetPassword,
        emailVerified: true,
      })
      .returning();

    const createdRow = { ...created };
    delete (createdRow as { passwordHash?: string }).passwordHash;
    void recordAudit({
      entity: "user",
      entityId: created.id,
      action: "create",
      oldValues: null,
      newValues: snapshot(createdRow as Record<string, unknown>),
    });
    return NextResponse.json(createdRow, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Insert failed" },
      { status: 409 },
    );
  }
}