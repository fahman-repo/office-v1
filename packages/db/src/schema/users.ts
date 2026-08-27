import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { sql, relations } from "drizzle-orm";
import { permissionRoles } from "./permission_roles";

export const users = sqliteTable("users", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  role: text("role", { enum: ["admin", "member", "viewer"] })
    .notNull()
    .default("member"),
  permissionRoleId: text("permission_role_id").references(
    () => permissionRoles.id,
    { onDelete: "set null" },
  ),
  avatarUrl: text("avatar_url"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),

  passwordHash: text("password_hash"),
  mustResetPassword: integer("must_reset_password", { mode: "boolean" })
    .notNull()
    .default(true),
  emailVerified: integer("email_verified", { mode: "boolean" })
    .notNull()
    .default(false),
  lastLoginAt: integer("last_login_at", { mode: "timestamp" }),
  failedLoginCount: integer("failed_login_count").notNull().default(0),
  lockedUntil: integer("locked_until", { mode: "timestamp" }),
});

export const usersRelations = relations(users, ({ one }) => ({
  permissionRole: one(permissionRoles, {
    fields: [users.permissionRoleId],
    references: [permissionRoles.id],
  }),
}));

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
