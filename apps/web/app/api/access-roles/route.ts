import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { desc, sql, like, and } from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requireRole, requirePermission } from "@/lib/api-guard";
import {
  ACTIONS,
  RESOURCES,
} from "@/lib/permissions/catalog";

export const dynamic = "force-dynamic";

const permissionSchema = z
  .array(z.string())
  .refine(
    (tokens) =>
      tokens.every((t) => {
        const [resource, action] = t.split(".");
        return (
          (RESOURCES as readonly string[]).includes(resource) &&
          (ACTIONS as readonly string[]).includes(action)
        );
      }),
    { message: "Unknown resource or action" },
  )
  .optional();

export async function GET(request: Request) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "access_roles", "view"); } catch (res) { return res as Response; }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q");

  const filters = [];
  if (q) {
    filters.push(like(schema.permissionRoles.name, `%${q}%`));
  }

  const rows = await db
    .select({
      id: schema.permissionRoles.id,
      name: schema.permissionRoles.name,
      description: schema.permissionRoles.description,
      isSystem: schema.permissionRoles.isSystem,
      createdAt: schema.permissionRoles.createdAt,
      updatedAt: schema.permissionRoles.updatedAt,
      userCount: sql<number>`(SELECT COUNT(*) FROM users WHERE permission_role_id = ${schema.permissionRoles.id})`,
      permissionCount: sql<number>`(SELECT COUNT(*) FROM permissions WHERE role_id = ${schema.permissionRoles.id})`,
    })
    .from(schema.permissionRoles)
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(desc(schema.permissionRoles.isSystem), schema.permissionRoles.name);

  return NextResponse.json(rows);
}

const createSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional().nullable(),
  permissions: permissionSchema,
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

  const { permissions, ...data } = parsed.data;

  try {
    const [role] = await db
      .insert(schema.permissionRoles)
      .values({
        name: data.name,
        description: data.description ?? null,
        isSystem: false,
      })
      .returning();

    if (permissions && permissions.length > 0) {
      await db.insert(schema.permissions).values(
        permissions.map((token) => {
          const [resource, action] = token.split(".") as [
            (typeof RESOURCES)[number],
            (typeof ACTIONS)[number],
          ];
          return { roleId: role.id, resource, action };
        }),
      );
    }

    void recordAudit({
      entity: "access_role",
      entityId: role.id,
      action: "create",
      oldValues: null,
      newValues: snapshot(role as unknown as Record<string, unknown>),
    });
    return NextResponse.json(role, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Insert failed" },
      { status: 409 },
    );
  }
}