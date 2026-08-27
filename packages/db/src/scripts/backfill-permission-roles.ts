/**
 * One-off backfill that creates the three default permission roles, grants
 * them their default permissions, and assigns each existing user the matching
 * permission role based on their `users.role`. Idempotent — system roles are
 * matched by name and only created if missing.
 *
 * Usage: pnpm --filter @office/db backfill:permission-roles
 */
import { db, schema } from "../index";
import { eq } from "drizzle-orm";
import {
  RESOURCES,
  ACTIONS,
  type Resource,
  type Action,
} from "../permissions-catalog";

type Grant = [Resource, Action];

const PERMISSION_ROLE_SEED = [
  { name: "Admin", description: "Full access. Mirrors the users.role='admin' bypass.", isSystem: true },
  { name: "Member", description: "Standard employee access: view most resources; create/update on personal workflows.", isSystem: true },
  { name: "Viewer", description: "Read-only window into operational resources.", isSystem: true },
];

function defaultGrants(name: string): Grant[] {
  if (name === "Admin") {
    const grants: Grant[] = [];
    for (const r of RESOURCES) for (const a of ACTIONS) grants.push([r, a]);
    return grants;
  }
  if (name === "Member") {
    return [
      ["dashboard", "view"],
      ["employees", "view"], ["departments", "view"], ["roles", "view"],
      ["customers", "view"], ["products", "view"], ["orders", "view"],
      ["business_trips", "view"], ["business_trips", "create"], ["business_trips", "update"],
      ["training", "view"],
      ["loans", "view"], ["loans", "create"],
      ["benefits_plans", "view"],
      ["benefits_enrollments", "view"], ["benefits_enrollments", "create"], ["benefits_enrollments", "update"],
      ["benefits_claims", "view"], ["benefits_claims", "create"], ["benefits_claims", "update"],
      ["onboarding_plans", "view"], ["onboarding_templates", "view"],
      ["time_off", "view"], ["time_off", "create"], ["time_off", "update"],
      ["attendance", "view"], ["attendance", "create"], ["attendance", "update"],
      ["cars", "view"],
      ["carpool_requests", "view"], ["carpool_requests", "create"], ["carpool_requests", "update"],
    ];
  }
  // Viewer
  return [
    ["dashboard", "view"],
    ["employees", "view"], ["departments", "view"], ["roles", "view"],
    ["customers", "view"], ["products", "view"], ["orders", "view"],
    ["business_trips", "view"],
    ["training", "view"],
    ["loans", "view"],
    ["benefits_plans", "view"], ["benefits_enrollments", "view"], ["benefits_claims", "view"],
    ["onboarding_plans", "view"], ["onboarding_templates", "view"],
    ["time_off", "view"],
    ["attendance", "view"],
    ["cars", "view"],
    ["carpool_requests", "view"],
  ];
}

async function main() {
  const existing = await db
    .select({ id: schema.permissionRoles.id, name: schema.permissionRoles.name })
    .from(schema.permissionRoles);

  const roleIds: Record<string, string> = {};
  for (const seed of PERMISSION_ROLE_SEED) {
    let row = existing.find((r) => r.name === seed.name);
    if (!row) {
      const [created] = await db
        .insert(schema.permissionRoles)
        .values(seed)
        .returning({ id: schema.permissionRoles.id, name: schema.permissionRoles.name });
      row = created!;
      console.log(`Created permission role: ${seed.name}`);
    }
    roleIds[seed.name] = row!.id;

    // Replace grants so the backfill is deterministic.
    await db.delete(schema.permissions).where(eq(schema.permissions.roleId, row!.id));
    await db.insert(schema.permissions).values(
      defaultGrants(seed.name).map(([resource, action]) => ({
        roleId: row!.id,
        resource,
        action,
      })),
    );
  }

  // Assign each user the permission role matching their users.role.
  const users = await db.select({ id: schema.users.id, role: schema.users.role }).from(schema.users);
  const map: Record<"admin" | "member" | "viewer", string> = {
    admin: roleIds.Admin,
    member: roleIds.Member,
    viewer: roleIds.Viewer,
  };
  for (const u of users) {
    await db
      .update(schema.users)
      .set({ permissionRoleId: map[u.role as "admin" | "member" | "viewer"] })
      .where(eq(schema.users.id, u.id));
  }

  console.log(`Backfilled permission roles for ${users.length} user(s).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});