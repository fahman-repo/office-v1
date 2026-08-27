import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requireRole, requirePermission } from "@/lib/api-guard";

export const dynamic = "force-dynamic";

async function loadUser(id: string) {
  const [row] = await db
    .select({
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
      updatedAt: schema.users.updatedAt,
    })
    .from(schema.users)
    .leftJoin(
      schema.permissionRoles,
      eq(schema.permissionRoles.id, schema.users.permissionRoleId),
    )
    .where(eq(schema.users.id, id));
  return row ?? null;
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  const { id } = await params;
  if (user.id !== id) {
    try { await requirePermission(user, "users", "view"); } catch (res) { return res as Response; }
  }

  const row = await loadUser(id);
  if (!row) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json(row);
}

const updateSchema = z.object({
  name: z.string().min(1).optional(),
  role: z.enum(["admin", "member", "viewer"]).optional(),
  permissionRoleId: z.string().optional().nullable(),
  mustResetPassword: z.boolean().optional(),
  lockedUntil: z
    .union([z.string().datetime(), z.null()])
    .optional()
    .nullable(),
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

  const before = await loadUser(id);
  if (!before) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (parsed.data.name !== undefined) updates.name = parsed.data.name;
  if (parsed.data.role !== undefined) updates.role = parsed.data.role;
  if (parsed.data.permissionRoleId !== undefined) {
    updates.permissionRoleId = parsed.data.permissionRoleId;
  }
  if (parsed.data.mustResetPassword !== undefined) {
    updates.mustResetPassword = parsed.data.mustResetPassword;
  }
  if (parsed.data.lockedUntil !== undefined) {
    updates.lockedUntil = parsed.data.lockedUntil
      ? new Date(parsed.data.lockedUntil)
      : null;
  }

  // Protect against removing the last admin or self-demotion.
  if (updates.role !== undefined || updates.permissionRoleId !== undefined) {
    const targetRole = (updates.role as string) ?? before.role;
    if (before.role === "admin" && targetRole !== "admin") {
      const [{ count }] = await db
        .select({ count: sql<number>`COUNT(*)` })
        .from(schema.users)
        .where(eq(schema.users.role, "admin"));
      if (count <= 1) {
        return NextResponse.json(
          { error: "Cannot demote the last remaining admin." },
          { status: 409 },
        );
      }
    }
  }

  try {
    const [updated] = await db
      .update(schema.users)
      .set(updates)
      .where(eq(schema.users.id, id))
      .returning();
    if (!updated) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const updatedRow = { ...updated };
    delete (updatedRow as { passwordHash?: string }).passwordHash;
    void recordAudit({
      entity: "user",
      entityId: id,
      action: "update",
      oldValues: snapshot(before as unknown as Record<string, unknown>),
      newValues: snapshot(updatedRow),
    });
    return NextResponse.json(updatedRow);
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
  if (user.id === id) {
    return NextResponse.json(
      { error: "You cannot delete your own account." },
      { status: 409 },
    );
  }

  const before = await loadUser(id);
  if (!before) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (before.role === "admin") {
    const [{ count }] = await db
      .select({ count: sql<number>`COUNT(*)` })
      .from(schema.users)
      .where(eq(schema.users.role, "admin"));
    if (count <= 1) {
      return NextResponse.json(
        { error: "Cannot delete the last remaining admin." },
        { status: 409 },
      );
    }
  }

  const [deleted] = await db
    .delete(schema.users)
    .where(eq(schema.users.id, id))
    .returning();
  if (!deleted) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const deletedRow = { ...deleted };
  delete (deletedRow as { passwordHash?: string }).passwordHash;
  void recordAudit({
    entity: "user",
    entityId: id,
    action: "delete",
    oldValues: snapshot(deletedRow),
    newValues: null,
  });
  return NextResponse.json({ ok: true });
}