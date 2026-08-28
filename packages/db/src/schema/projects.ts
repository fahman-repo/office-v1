import { sqliteTable, text, integer, real, index, uniqueIndex } from "drizzle-orm/sqlite-core";
import { sql, relations } from "drizzle-orm";
import { employees } from "./employees";
import { departments } from "./departments";
import { tasks } from "./tasks";

export const PROJECT_STATUSES = [
  "planning",
  "active",
  "on_hold",
  "completed",
  "cancelled",
] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const PROJECT_PRIORITIES = ["low", "medium", "high", "urgent"] as const;
export type ProjectPriority = (typeof PROJECT_PRIORITIES)[number];

export const projects = sqliteTable(
  "projects",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),

    name: text("name").notNull(),
    code: text("code").notNull(),
    description: text("description"),

    departmentId: text("department_id").references(() => departments.id, {
      onDelete: "set null",
    }),
    managerId: text("manager_id").references(() => employees.id, {
      onDelete: "set null",
    }),

    status: text("status", { enum: PROJECT_STATUSES })
      .notNull()
      .default("planning"),
    priority: text("priority", { enum: PROJECT_PRIORITIES })
      .notNull()
      .default("medium"),

    startDate: integer("start_date", { mode: "timestamp" }),
    targetEndDate: integer("target_end_date", { mode: "timestamp" }),
    actualEndDate: integer("actual_end_date", { mode: "timestamp" }),

    budget: real("budget").notNull().default(0),
    currency: text("currency").notNull().default("IDR"),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    codeIdx: uniqueIndex("projects_code_unique").on(t.code),
    statusIdx: index("projects_status_idx").on(t.status),
    departmentIdx: index("projects_department_idx").on(t.departmentId),
    managerIdx: index("projects_manager_idx").on(t.managerId),
  }),
);

export const projectsRelations = relations(projects, ({ one, many }) => ({
  department: one(departments, {
    fields: [projects.departmentId],
    references: [departments.id],
  }),
  manager: one(employees, {
    fields: [projects.managerId],
    references: [employees.id],
    relationName: "project_manager",
  }),
  tasks: many(tasks, { relationName: "project_tasks" }),
}));

export type Project = typeof projects.$inferSelect;
export type NewProject = typeof projects.$inferInsert;
