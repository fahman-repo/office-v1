import { sqliteTable, text, integer, index, uniqueIndex } from "drizzle-orm/sqlite-core";
import { sql, relations } from "drizzle-orm";
import { employees } from "./employees";
import { onboardingTemplates } from "./onboarding_templates";
import { trainingEnrollments } from "./trainings";
import {
  ONBOARDING_TASK_CATEGORIES,
  ONBOARDING_OWNER_ROLES,
  type OnboardingTaskCategory,
  type OnboardingOwnerRole,
} from "./onboarding_templates";

export const ONBOARDING_PLAN_STATUSES = [
  "not_started",
  "in_progress",
  "completed",
  "cancelled",
] as const;
export type OnboardingPlanStatus = (typeof ONBOARDING_PLAN_STATUSES)[number];

export const ONBOARDING_TASK_STATUSES = [
  "pending",
  "in_progress",
  "completed",
  "skipped",
  "blocked",
] as const;
export type OnboardingTaskStatus = (typeof ONBOARDING_TASK_STATUSES)[number];

export const onboardingPlans = sqliteTable(
  "onboarding_plans",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    employeeId: text("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    templateId: text("template_id").references(() => onboardingTemplates.id, {
      onDelete: "set null",
    }),
    status: text("status", { enum: ONBOARDING_PLAN_STATUSES })
      .notNull()
      .default("not_started"),
    startDate: integer("start_date", { mode: "timestamp" }).notNull(),
    targetCompletionDate: integer("target_completion_date", { mode: "timestamp" }),
    completedAt: integer("completed_at", { mode: "timestamp" }),
    assignedBy: text("assigned_by"),
    notes: text("notes"),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    employeeIdx: uniqueIndex("onboarding_plans_employee_idx").on(t.employeeId),
    statusIdx: index("onboarding_plans_status_idx").on(t.status),
    templateIdx: index("onboarding_plans_template_idx").on(t.templateId),
  }),
);

export const onboardingPlanTasks = sqliteTable(
  "onboarding_plan_tasks",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    planId: text("plan_id")
      .notNull()
      .references(() => onboardingPlans.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    category: text("category", { enum: ONBOARDING_TASK_CATEGORIES })
      .notNull()
      .default("other")
      .$type<OnboardingTaskCategory>(),
    ownerRole: text("owner_role", { enum: ONBOARDING_OWNER_ROLES })
      .notNull()
      .default("hr")
      .$type<OnboardingOwnerRole>(),
    dueDate: integer("due_date", { mode: "timestamp" }),
    status: text("status", { enum: ONBOARDING_TASK_STATUSES })
      .notNull()
      .default("pending"),
    completedAt: integer("completed_at", { mode: "timestamp" }),
    completedBy: text("completed_by"),
    note: text("note"),
    orderIndex: integer("order_index").notNull(),
    trainingEnrollmentId: text("training_enrollment_id").references(
      () => trainingEnrollments.id,
      { onDelete: "set null" },
    ),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    planIdx: index("onboarding_plan_tasks_plan_idx").on(t.planId),
    orderIdx: index("onboarding_plan_tasks_order_idx").on(t.planId, t.orderIndex),
    statusIdx: index("onboarding_plan_tasks_status_idx").on(t.status),
  }),
);

export const onboardingPlansRelations = relations(onboardingPlans, ({ one, many }) => ({
  employee: one(employees, {
    fields: [onboardingPlans.employeeId],
    references: [employees.id],
  }),
  template: one(onboardingTemplates, {
    fields: [onboardingPlans.templateId],
    references: [onboardingTemplates.id],
  }),
  tasks: many(onboardingPlanTasks),
}));

export const onboardingPlanTasksRelations = relations(
  onboardingPlanTasks,
  ({ one }) => ({
    plan: one(onboardingPlans, {
      fields: [onboardingPlanTasks.planId],
      references: [onboardingPlans.id],
    }),
    trainingEnrollment: one(trainingEnrollments, {
      fields: [onboardingPlanTasks.trainingEnrollmentId],
      references: [trainingEnrollments.id],
    }),
  }),
);

export type OnboardingPlan = typeof onboardingPlans.$inferSelect;
export type NewOnboardingPlan = typeof onboardingPlans.$inferInsert;
export type OnboardingPlanTask = typeof onboardingPlanTasks.$inferSelect;
export type NewOnboardingPlanTask = typeof onboardingPlanTasks.$inferInsert;
