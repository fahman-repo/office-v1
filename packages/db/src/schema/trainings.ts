import { sqliteTable, text, integer, real, index } from "drizzle-orm/sqlite-core";
import { sql, relations } from "drizzle-orm";
import { employees } from "./employees";

export const TRAINING_STATUSES = [
  "draft",
  "scheduled",
  "in_progress",
  "completed",
  "cancelled",
] as const;
export type TrainingStatus = (typeof TRAINING_STATUSES)[number];

export const TRAINING_CATEGORIES = [
  "technical",
  "leadership",
  "compliance",
  "soft_skills",
  "product",
  "onboarding",
  "other",
] as const;
export type TrainingCategory = (typeof TRAINING_CATEGORIES)[number];

export const TRAINING_LOCATIONS = [
  "office",
  "remote",
  "offsite",
  "external_venue",
] as const;
export type TrainingLocation = (typeof TRAINING_LOCATIONS)[number];

export const ENROLLMENT_STATUSES = [
  "pending",
  "approved",
  "waitlisted",
  "rejected",
  "cancelled",
  "completed",
  "no_show",
] as const;
export type EnrollmentStatus = (typeof ENROLLMENT_STATUSES)[number];

export const trainings = sqliteTable(
  "trainings",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),

    title: text("title").notNull(),
    description: text("description"),
    category: text("category", { enum: TRAINING_CATEGORIES })
      .notNull()
      .default("other"),

    // Schedule
    startAt: integer("start_at", { mode: "timestamp" }).notNull(),
    endAt: integer("end_at", { mode: "timestamp" }).notNull(),
    location: text("location", { enum: TRAINING_LOCATIONS })
      .notNull()
      .default("office"),
    venue: text("venue"),

    // Delivery
    trainerName: text("trainer_name").notNull(),
    trainerEmail: text("trainer_email"),
    capacity: integer("capacity"),
    materialsUrl: text("materials_url"),
    prerequisites: text("prerequisites"),

    status: text("status", { enum: TRAINING_STATUSES })
      .notNull()
      .default("draft"),

    // Audit
    createdBy: text("created_by"),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    statusIdx: index("trainings_status_idx").on(t.status),
    startAtIdx: index("trainings_start_at_idx").on(t.startAt),
    categoryIdx: index("trainings_category_idx").on(t.category),
  }),
);

export const trainingEnrollments = sqliteTable(
  "training_enrollments",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),

    trainingId: text("training_id")
      .notNull()
      .references(() => trainings.id, { onDelete: "cascade" }),
    employeeId: text("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),

    status: text("status", { enum: ENROLLMENT_STATUSES })
      .notNull()
      .default("pending"),

    // Whether the employee initiated the request (true) or HR assigned them
    // directly (false). Only relevant for status='pending' (employee
    // request) vs status='approved' (HR assignment).
    employeeInitiated: integer("employee_initiated", { mode: "boolean" })
      .notNull()
      .default(false),

    // Decision metadata
    requestedAt: integer("requested_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    decidedAt: integer("decided_at", { mode: "timestamp" }),
    decidedBy: text("decided_by").references(() => employees.id, {
      onDelete: "set null",
    }),
    decisionNote: text("decision_note"),

    // Completion metadata
    attendanceScore: real("attendance_score"),
    feedback: text("feedback"),

    cancelledAt: integer("cancelled_at", { mode: "timestamp" }),
    cancellationReason: text("cancellation_reason"),
  },
  (t) => ({
    trainingIdx: index("training_enrollments_training_idx").on(t.trainingId),
    employeeIdx: index("training_enrollments_employee_idx").on(t.employeeId),
    statusIdx: index("training_enrollments_status_idx").on(t.status),
    uniqEmployeeTraining: index("training_enrollments_uniq").on(
      t.trainingId,
      t.employeeId,
    ),
  }),
);

export const trainingsRelations = relations(trainings, ({ many }) => ({
  enrollments: many(trainingEnrollments),
}));

export const trainingEnrollmentsRelations = relations(
  trainingEnrollments,
  ({ one }) => ({
    training: one(trainings, {
      fields: [trainingEnrollments.trainingId],
      references: [trainings.id],
    }),
    employee: one(employees, {
      fields: [trainingEnrollments.employeeId],
      references: [employees.id],
    }),
    decidedByEmployee: one(employees, {
      fields: [trainingEnrollments.decidedBy],
      references: [employees.id],
      relationName: "training_enrollment_decision",
    }),
  }),
);

export type Training = typeof trainings.$inferSelect;
export type NewTraining = typeof trainings.$inferInsert;
export type TrainingEnrollment = typeof trainingEnrollments.$inferSelect;
export type NewTrainingEnrollment = typeof trainingEnrollments.$inferInsert;
