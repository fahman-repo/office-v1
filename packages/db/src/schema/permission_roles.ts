import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core";
import { sql, relations } from "drizzle-orm";
import { users } from "./users";
import { permissions } from "./permissions";

export const permissionRoles = sqliteTable(
  "permission_roles",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    name: text("name").notNull().unique(),
    description: text("description"),
    isSystem: integer("is_system", { mode: "boolean" })
      .notNull()
      .default(false),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    nameIdx: index("permission_roles_name_idx").on(t.name),
  }),
);

export const permissionRolesRelations = relations(
  permissionRoles,
  ({ many }) => ({
    permissions: many(permissions),
    users: many(users),
  }),
);

export type PermissionRole = typeof permissionRoles.$inferSelect;
export type NewPermissionRole = typeof permissionRoles.$inferInsert;