import "server-only";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import type { CurrentUser } from "@/lib/session";
import { RESOURCES, ACTIONS, type Resource, type Action } from "./catalog";

type PermissionSet = Set<string>; // "resource.action"

/**
 * In-memory memo per request, keyed by user.id. The dashboard layout renders
 * once per request, so a single fetch + memo is sufficient.
 */
const memo = new Map<string, PermissionSet>();

export async function getEffectivePermissions(
  user: CurrentUser,
): Promise<PermissionSet> {
  const cached = memo.get(user.id);
  if (cached) return cached;

  if (user.role === "admin") {
    const all = new Set<string>();
    for (const r of RESOURCES) for (const a of ACTIONS) all.add(`${r}.${a}`);
    memo.set(user.id, all);
    return all;
  }

  if (!user.permissionRoleId) {
    memo.set(user.id, new Set());
    return memo.get(user.id)!;
  }

  const rows = await db
    .select({
      resource: schema.permissions.resource,
      action: schema.permissions.action,
    })
    .from(schema.permissions)
    .where(eq(schema.permissions.roleId, user.permissionRoleId));

  const set = new Set<string>();
  for (const row of rows) set.add(`${row.resource}.${row.action}`);
  memo.set(user.id, set);
  return set;
}

export function canDo(
  perms: PermissionSet,
  resource: Resource,
  action: Action,
): boolean {
  return perms.has(`${resource}.${action}`);
}

/**
 * Throws a 403 Response if the user lacks `action` on `resource`.
 * Admins (user.role === "admin") always pass.
 */
export async function requirePermission(
  user: CurrentUser,
  resource: Resource,
  action: Action,
): Promise<void> {
  if (user.role === "admin") return; // hard bypass
  const perms = await getEffectivePermissions(user);
  if (!canDo(perms, resource, action)) {
    throw new Response(
      JSON.stringify({ error: "Forbidden", resource, action }),
      { status: 403, headers: { "Content-Type": "application/json" } },
    );
  }
}

/**
 * Non-throwing variant for use in pages / sidebar filtering. Defaults to the
 * `view` action.
 */
export async function canView(
  user: CurrentUser,
  resource: Resource,
  action: Action = "view",
): Promise<boolean> {
  if (user.role === "admin") return true;
  const perms = await getEffectivePermissions(user);
  return canDo(perms, resource, action);
}