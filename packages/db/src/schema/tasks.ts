import {
  sqliteTable,
  text,
  integer,
  real,
  index,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { sql, relations } from "drizzle-orm";
import { employees } from "./employees";
import { projects } from "./projects";

export const TASK_STATUSES = [
  "backlog",
  "planned",
  "in_progress",
  "in_review",
  "done",
  "blocked",
  "cancelled",
] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_PRIORITIES = [
  "low",
  "medium",
  "high",
  "urgent",
] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const tasks = sqliteTable(
  "tasks",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),

    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    taskNumber: text("task_number").notNull(),

    title: text("title").notNull(),
    description: text("description"),

    assigneeId: text("assignee_id").references(() => employees.id, {
      onDelete: "set null",
    }),
    creatorId: text("creator_id").references(() => employees.id, {
      onDelete: "set null",
    }),

    status: text("status", { enum: TASK_STATUSES })
      .notNull()
      .default("planned"),
    priority: text("priority", { enum: TASK_PRIORITIES })
      .notNull()
      .default("medium"),

    estimatedHours: real("estimated_hours").notNull().default(0),
    loggedHours: real("logged_hours").notNull().default(0),

    startDate: integer("start_date", { mode: "timestamp" }),
    dueDate: integer("due_date", { mode: "timestamp" }),
    completedAt: integer("completed_at", { mode: "timestamp" }),

    orderIndex: integer("order_index").notNull().default(0),
    tags: text("tags", { mode: "json" }).$type<string[]>(),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    taskNumberIdx: uniqueIndex("tasks_task_number_unique").on(t.taskNumber),
    projectIdx: index("tasks_project_idx").on(t.projectId),
    assigneeIdx: index("tasks_assignee_idx").on(t.assigneeId),
    statusIdx: index("tasks_status_idx").on(t.status),
    dueDateIdx: index("tasks_due_date_idx").on(t.dueDate),
    priorityIdx: index("tasks_priority_idx").on(t.priority),
  }),
);

export const taskTimeLogs = sqliteTable(
  "task_time_logs",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    taskId: text("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    employeeId: text("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    hours: real("hours").notNull(),
    workDate: integer("work_date", { mode: "timestamp" }).notNull(),
    note: text("note"),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    taskIdx: index("task_time_logs_task_idx").on(t.taskId),
    empIdx: index("task_time_logs_employee_idx").on(t.employeeId),
    workDateIdx: index("task_time_logs_work_date_idx").on(t.workDate),
  }),
);

export const tasksRelations = relations(tasks, ({ one, many }) => ({
  project: one(projects, {
    fields: [tasks.projectId],
    references: [projects.id],
    relationName: "project_tasks",
  }),
  assignee: one(employees, {
    fields: [tasks.assigneeId],
    references: [employees.id],
    relationName: "task_assignee",
  }),
  creator: one(employees, {
    fields: [tasks.creatorId],
    references: [employees.id],
    relationName: "task_creator",
  }),
  timeLogs: many(taskTimeLogs),
}));

export const taskTimeLogsRelations = relations(taskTimeLogs, ({ one }) => ({
  task: one(tasks, {
    fields: [taskTimeLogs.taskId],
    references: [tasks.id],
  }),
  employee: one(employees, {
    fields: [taskTimeLogs.employeeId],
    references: [employees.id],
    relationName: "task_time_log_employee",
  }),
}));

export type Task = typeof tasks.$inferSelect;
export type NewTask = typeof tasks.$inferInsert;
export type TaskTimeLog = typeof taskTimeLogs.$inferSelect;
export type NewTaskTimeLog = typeof taskTimeLogs.$inferInsert;
