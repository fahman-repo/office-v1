import {
  sqliteTable,
  text,
  integer,
  primaryKey,
  index,
} from "drizzle-orm/sqlite-core";
import { sql, relations } from "drizzle-orm";
import { permissionRoles } from "./permission_roles";

/**
 * Join table: one row per (role, resource, action) tuple.
 * `resource` is a free-form string validated against the canonical list in
 * `packages/db/src/permissions-catalog.ts`. `action` is constrained to
 * {view, create, update, delete} at the DB level.
 */
export const permissions = sqliteTable(
  "permissions",
  {
    roleId: text("role_id")
      .notNull()
      .references(() => permissionRoles.id, { onDelete: "cascade" }),
    resource: text("resource").notNull(),
    action: text("action", { enum: ["view", "create", "update", "delete"] }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.roleId, t.resource, t.action] }),
    resourceIdx: index("permissions_resource_idx").on(t.resource, t.action),
  }),
);

export const permissionsRelations = relations(permissions, ({ one }) => ({
  role: one(permissionRoles, {
    fields: [permissions.roleId],
    references: [permissionRoles.id],
  }),
}));

export type Permission = typeof permissions.$inferSelect;
export type NewPermission = typeof permissions.$inferInsert;