import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requireRole, requirePermission } from "@/lib/api-guard";
import {
  ACTIONS,
  RESOURCES,
  type Resource,
  type Action,
} from "@/lib/permissions/catalog";

export const dynamic = "force-dynamic";

const permissionSchema = z.array(z.string()).refine(
  (tokens) =>
    tokens.every((t) => {
      const [resource, action] = t.split(".");
      return (
        (RESOURCES as readonly string[]).includes(resource) &&
        (ACTIONS as readonly string[]).includes(action)
      );
    }),
  { message: "Unknown resource or action" },
);

async function loadRoleWithPermissions(id: string) {
  const [role] = await db
    .select({
      id: schema.permissionRoles.id,
      name: schema.permissionRoles.name,
      description: schema.permissionRoles.description,
      isSystem: schema.permissionRoles.isSystem,
      createdAt: schema.permissionRoles.createdAt,
      updatedAt: schema.permissionRoles.updatedAt,
    })
    .from(schema.permissionRoles)
    .where(eq(schema.permissionRoles.id, id));
  if (!role) return null;

  const permRows = await db
    .select({
      resource: schema.permissions.resource,
      action: schema.permissions.action,
    })
    .from(schema.permissions)
    .where(eq(schema.permissions.roleId, id));

  return {
    role,
    permissions: permRows.map((p) => `${p.resource}.${p.action}`),
  };
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "access_roles", "view"); } catch (res) { return res as Response; }

  const { id } = await params;
  const result = await loadRoleWithPermissions(id);
  if (!result) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json(result);
}

const updateSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().optional().nullable(),
  permissions: permissionSchema.optional(),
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

  const role = await loadRoleWithPermissions(id);
  if (!role) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (parsed.data.name !== undefined) updates.name = parsed.data.name;
  if (parsed.data.description !== undefined) updates.description = parsed.data.description;

  const oldPerms = role.permissions;
  let newPerms = oldPerms;
  const nextName = parsed.data.name ?? role.role.name;
  const nextDescription =
    parsed.data.description !== undefined
      ? parsed.data.description
      : role.role.description;

  try {
    await db
      .update(schema.permissionRoles)
      .set(updates)
      .where(eq(schema.permissionRoles.id, id));

    if (parsed.data.permissions) {
      await db
        .delete(schema.permissions)
        .where(eq(schema.permissions.roleId, id));
      const tuples = parsed.data.permissions.map((token) => {
        const [resource, action] = token.split(".") as [Resource, Action];
        return { roleId: id, resource, action };
      });
      await db.insert(schema.permissions).values(tuples);
      newPerms = parsed.data.permissions;
    }

    const result = {
      id,
      name: nextName,
      description: nextDescription,
      permissions: newPerms,
    };

    void recordAudit({
      entity: "access_role",
      entityId: id,
      action: "update",
      oldValues: {
        name: role.role.name,
        description: role.role.description,
        permissions: oldPerms,
      },
      newValues: {
        name: result.name,
        description: result.description,
        permissions: result.permissions,
      },
    });

    return NextResponse.json(result);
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
  const role = await loadRoleWithPermissions(id);
  if (!role) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (role.role.isSystem) {
    return NextResponse.json(
      { error: "Cannot delete a system role." },
      { status: 403 },
    );
  }
  const [{ count }] = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(schema.users)
    .where(eq(schema.users.permissionRoleId, id));
  if (count > 0) {
    return NextResponse.json(
      { error: `Cannot delete: ${count} user(s) have this role.` },
      { status: 409 },
    );
  }

  const [deleted] = await db
    .delete(schema.permissionRoles)
    .where(eq(schema.permissionRoles.id, id))
    .returning();
  if (!deleted) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  void recordAudit({
    entity: "access_role",
    entityId: id,
    action: "delete",
    oldValues: snapshot(deleted as unknown as Record<string, unknown>),
    newValues: null,
  });
  return NextResponse.json({ ok: true });
}