import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core";
import { sql, relations } from "drizzle-orm";
import { departments } from "./departments";
import { trainings } from "./trainings";

export const ONBOARDING_TASK_CATEGORIES = [
  "paperwork",
  "equipment",
  "training",
  "meeting",
  "access",
  "other",
] as const;
export type OnboardingTaskCategory = (typeof ONBOARDING_TASK_CATEGORIES)[number];

export const ONBOARDING_OWNER_ROLES = ["hr", "manager", "employee"] as const;
export type OnboardingOwnerRole = (typeof ONBOARDING_OWNER_ROLES)[number];

export const onboardingTemplates = sqliteTable(
  "onboarding_templates",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    name: text("name").notNull().unique(),
    description: text("description"),
    departmentId: text("department_id").references(() => departments.id, {
      onDelete: "set null",
    }),
    estimatedDays: integer("estimated_days"),
    createdBy: text("created_by"),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    departmentIdx: index("onboarding_templates_department_idx").on(t.departmentId),
  }),
);

export const onboardingTemplateTasks = sqliteTable(
  "onboarding_template_tasks",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    templateId: text("template_id")
      .notNull()
      .references(() => onboardingTemplates.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    category: text("category", { enum: ONBOARDING_TASK_CATEGORIES })
      .notNull()
      .default("other"),
    ownerRole: text("owner_role", { enum: ONBOARDING_OWNER_ROLES })
      .notNull()
      .default("hr"),
    dueOffsetDays: integer("due_offset_days").notNull().default(0),
    trainingId: text("training_id").references(() => trainings.id, {
      onDelete: "set null",
    }),
    orderIndex: integer("order_index").notNull(),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    templateIdx: index("onboarding_template_tasks_template_idx").on(t.templateId),
    orderIdx: index("onboarding_template_tasks_order_idx").on(
      t.templateId,
      t.orderIndex,
    ),
  }),
);

export const onboardingTemplatesRelations = relations(
  onboardingTemplates,
  ({ one, many }) => ({
    department: one(departments, {
      fields: [onboardingTemplates.departmentId],
      references: [departments.id],
    }),
    tasks: many(onboardingTemplateTasks),
  }),
);

export const onboardingTemplateTasksRelations = relations(
  onboardingTemplateTasks,
  ({ one }) => ({
    template: one(onboardingTemplates, {
      fields: [onboardingTemplateTasks.templateId],
      references: [onboardingTemplates.id],
    }),
    training: one(trainings, {
      fields: [onboardingTemplateTasks.trainingId],
      references: [trainings.id],
    }),
  }),
);

export type OnboardingTemplate = typeof onboardingTemplates.$inferSelect;
export type NewOnboardingTemplate = typeof onboardingTemplates.$inferInsert;
export type OnboardingTemplateTask = typeof onboardingTemplateTasks.$inferSelect;
export type NewOnboardingTemplateTask = typeof onboardingTemplateTasks.$inferInsert;
