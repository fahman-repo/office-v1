import "server-only";
import { getEffectivePermissions, canDo } from "./guards";
import type { Resource, Action } from "./catalog";
import type { CurrentUser } from "@/lib/session";

export type PagePermissions = {
  canView: boolean;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
};

async function fromPermissions(
  user: CurrentUser,
  resource: Resource,
): Promise<PagePermissions> {
  const perms = await getEffectivePermissions(user);
  return {
    canView: canDo(perms, resource, "view"),
    canCreate: canDo(perms, resource, "create"),
    canUpdate: canDo(perms, resource, "update"),
    canDelete: canDo(perms, resource, "delete"),
  };
}

/**
 * Resolve view/create/update/delete booleans for a permission-catalog resource.
 * Admins always get every flag set to true (matching `requirePermission`).
 */
export async function resolveCrudPermissions(
  user: CurrentUser,
  resource: Resource,
): Promise<PagePermissions> {
  if (user.role === "admin") {
    return { canView: true, canCreate: true, canUpdate: true, canDelete: true };
  }
  return fromPermissions(user, resource);
}

/**
 * Resolve permissions for a module whose API is admin-gated. Non-admins get
 * only `view` so the list page stays usable for read-only inspection while
 * every mutation affordance is hidden.
 */
export async function resolveAdminOnly(
  user: CurrentUser,
  resource?: Resource,
): Promise<PagePermissions> {
  if (user.role === "admin") {
    return { canView: true, canCreate: true, canUpdate: true, canDelete: true };
  }
  const view =
    resource !== undefined ? canDo(await getEffectivePermissions(user), resource, "view") : true;
  return {
    canView: view,
    canCreate: false,
    canUpdate: false,
    canDelete: false,
  };
}

export const ALL_ACTIONS: readonly Action[] = ["view", "create", "update", "delete"];
