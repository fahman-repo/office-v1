import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core";
import { sql, relations } from "drizzle-orm";
import { employees } from "./employees";

export const roles = sqliteTable(
  "roles",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    name: text("name").notNull().unique(),
    description: text("description"),
    level: integer("level").notNull().default(1),
    isSystem: integer("is_system", { mode: "boolean" }).notNull().default(false),
    isHr: integer("is_hr", { mode: "boolean" }).notNull().default(false),
    isOps: integer("is_ops", { mode: "boolean" }).notNull().default(false),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    nameIdx: index("roles_name_idx").on(t.name),
    levelIdx: index("roles_level_idx").on(t.level),
  }),
);

export const rolesRelations = relations(roles, ({ many }) => ({
  employees: many(employees),
}));

export type Role = typeof roles.$inferSelect;
export type NewRole = typeof roles.$inferInsert;
