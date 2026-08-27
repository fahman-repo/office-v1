import { sqliteTable, text, integer, real, index, uniqueIndex } from "drizzle-orm/sqlite-core";
import { sql, relations } from "drizzle-orm";
import { employees } from "./employees";

export const BENEFIT_CATEGORIES = [
  "health",
  "dental",
  "vision",
  "life",
  "disability",
  "wellness",
  "other",
] as const;
export type BenefitCategory = (typeof BENEFIT_CATEGORIES)[number];

export const BENEFIT_PLAN_STATUSES = [
  "draft",
  "active",
  "suspended",
  "archived",
] as const;
export type BenefitPlanStatus = (typeof BENEFIT_PLAN_STATUSES)[number];

export const BENEFIT_ENROLLMENT_STATUSES = [
  "pending",
  "active",
  "ended",
  "cancelled",
] as const;
export type BenefitEnrollmentStatus =
  (typeof BENEFIT_ENROLLMENT_STATUSES)[number];

export const CLAIM_STATUSES = [
  "draft",
  "pending_manager",
  "pending_hr",
  "approved",
  "rejected",
  "paid",
  "cancelled",
] as const;
export type ClaimStatus = (typeof CLAIM_STATUSES)[number];

export const DEPENDENT_RELATIONSHIPS = [
  "spouse",
  "child",
  "other",
] as const;
export type DependentRelationship = (typeof DEPENDENT_RELATIONSHIPS)[number];

export const CLAIM_CATEGORIES = [
  "medical",
  "dental",
  "vision",
  "pharmacy",
  "wellness",
  "other",
] as const;
export type ClaimCategory = (typeof CLAIM_CATEGORIES)[number];

export const benefitPlans = sqliteTable(
  "benefit_plans",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),

    name: text("name").notNull(),
    code: text("code").notNull().unique(),
    category: text("category", { enum: BENEFIT_CATEGORIES })
      .notNull()
      .default("other"),
    description: text("description"),
    provider: text("provider"),

    status: text("status", { enum: BENEFIT_PLAN_STATUSES })
      .notNull()
      .default("active"),

    coverageAmount: real("coverage_amount"),

    createdBy: text("created_by").references(() => employees.id, {
      onDelete: "set null",
    }),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    codeIdx: index("benefit_plans_code_idx").on(t.code),
    categoryIdx: index("benefit_plans_category_idx").on(t.category),
    statusIdx: index("benefit_plans_status_idx").on(t.status),
  }),
);

export const benefitPlanTiers = sqliteTable(
  "benefit_plan_tiers",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    planId: text("plan_id")
      .notNull()
      .references(() => benefitPlans.id, { onDelete: "cascade" }),

    name: text("name").notNull(),
    monthlyPremium: real("monthly_premium").notNull().default(0),
    currency: text("currency").notNull().default("IDR"),
    employeeContributionPct: real("employee_contribution_pct")
      .notNull()
      .default(100),
    sortOrder: integer("sort_order").notNull().default(0),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    planIdx: index("benefit_plan_tiers_plan_idx").on(t.planId),
  }),
);

export const benefitEnrollments = sqliteTable(
  "benefit_enrollments",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),

    employeeId: text("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    planId: text("plan_id")
      .notNull()
      .references(() => benefitPlans.id, { onDelete: "restrict" }),
    tierId: text("tier_id")
      .notNull()
      .references(() => benefitPlanTiers.id, { onDelete: "restrict" }),

    status: text("status", { enum: BENEFIT_ENROLLMENT_STATUSES })
      .notNull()
      .default("active"),

    effectiveDate: integer("effective_date", { mode: "timestamp" }).notNull(),
    endDate: integer("end_date", { mode: "timestamp" }),

    monthlyPremium: real("monthly_premium").notNull().default(0),
    currency: text("currency").notNull().default("IDR"),

    notes: text("notes"),

    decidedBy: text("decided_by").references(() => employees.id, {
      onDelete: "set null",
    }),
    decidedAt: integer("decided_at", { mode: "timestamp" }),
    decisionNote: text("decision_note"),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    employeeIdx: index("benefit_enrollments_employee_idx").on(t.employeeId),
    planIdx: index("benefit_enrollments_plan_idx").on(t.planId),
    statusIdx: index("benefit_enrollments_status_idx").on(t.status),
    uniqEmployeePlan: uniqueIndex("benefit_enrollments_emp_plan_uq").on(
      t.employeeId,
      t.planId,
    ),
  }),
);

export const benefitDependents = sqliteTable(
  "benefit_dependents",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    enrollmentId: text("enrollment_id")
      .notNull()
      .references(() => benefitEnrollments.id, { onDelete: "cascade" }),

    fullName: text("full_name").notNull(),
    relationship: text("relationship", { enum: DEPENDENT_RELATIONSHIPS })
      .notNull(),
    dateOfBirth: integer("date_of_birth", { mode: "timestamp" }),
    gender: text("gender"),
    idNumber: text("id_number"),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    enrollmentIdx: index("benefit_dependents_enrollment_idx").on(
      t.enrollmentId,
    ),
  }),
);

export const benefitClaims = sqliteTable(
  "benefit_claims",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),

    enrollmentId: text("enrollment_id")
      .notNull()
      .references(() => benefitEnrollments.id, { onDelete: "restrict" }),
    employeeId: text("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),

    category: text("category", { enum: CLAIM_CATEGORIES })
      .notNull()
      .default("medical"),
    serviceDate: integer("service_date", { mode: "timestamp" }).notNull(),
    providerName: text("provider_name").notNull(),
    diagnosisCode: text("diagnosis_code"),
    description: text("description"),

    amount: real("amount").notNull(),
    currency: text("currency").notNull().default("IDR"),

    status: text("status", { enum: CLAIM_STATUSES })
      .notNull()
      .default("draft"),

    managerDecisionBy: text("manager_decision_by").references(
      () => employees.id,
      { onDelete: "set null" },
    ),
    managerDecisionAt: integer("manager_decision_at", { mode: "timestamp" }),
    managerComment: text("manager_comment"),

    hrDecisionBy: text("hr_decision_by").references(() => employees.id, {
      onDelete: "set null",
    }),
    hrDecisionAt: integer("hr_decision_at", { mode: "timestamp" }),
    hrComment: text("hr_comment"),

    paidAt: integer("paid_at", { mode: "timestamp" }),
    paidBy: text("paid_by").references(() => employees.id, {
      onDelete: "set null",
    }),
    paymentReference: text("payment_reference"),

    cancelledAt: integer("cancelled_at", { mode: "timestamp" }),
    cancellationReason: text("cancellation_reason"),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    employeeIdx: index("benefit_claims_employee_idx").on(t.employeeId),
    enrollmentIdx: index("benefit_claims_enrollment_idx").on(t.enrollmentId),
    statusIdx: index("benefit_claims_status_idx").on(t.status),
    serviceDateIdx: index("benefit_claims_service_date_idx").on(t.serviceDate),
    createdIdx: index("benefit_claims_created_idx").on(t.createdAt),
    managerIdx: index("benefit_claims_manager_idx").on(t.managerDecisionBy),
    hrIdx: index("benefit_claims_hr_idx").on(t.hrDecisionBy),
    paidByIdx: index("benefit_claims_paid_by_idx").on(t.paidBy),
  }),
);

export const benefitPlansRelations = relations(
  benefitPlans,
  ({ one, many }) => ({
    createdByEmployee: one(employees, {
      fields: [benefitPlans.createdBy],
      references: [employees.id],
      relationName: "benefit_plan_created_by",
    }),
    tiers: many(benefitPlanTiers),
    enrollments: many(benefitEnrollments),
  }),
);

export const benefitPlanTiersRelations = relations(
  benefitPlanTiers,
  ({ one, many }) => ({
    plan: one(benefitPlans, {
      fields: [benefitPlanTiers.planId],
      references: [benefitPlans.id],
    }),
    enrollments: many(benefitEnrollments),
  }),
);

export const benefitEnrollmentsRelations = relations(
  benefitEnrollments,
  ({ one, many }) => ({
    employee: one(employees, {
      fields: [benefitEnrollments.employeeId],
      references: [employees.id],
      relationName: "benefit_enrollment_employee",
    }),
    plan: one(benefitPlans, {
      fields: [benefitEnrollments.planId],
      references: [benefitPlans.id],
    }),
    tier: one(benefitPlanTiers, {
      fields: [benefitEnrollments.tierId],
      references: [benefitPlanTiers.id],
      relationName: "benefit_enrollment_tier",
    }),
    decidedByEmployee: one(employees, {
      fields: [benefitEnrollments.decidedBy],
      references: [employees.id],
      relationName: "benefit_enrollment_decided_by",
    }),
    dependents: many(benefitDependents),
    claims: many(benefitClaims),
  }),
);

export const benefitDependentsRelations = relations(
  benefitDependents,
  ({ one }) => ({
    enrollment: one(benefitEnrollments, {
      fields: [benefitDependents.enrollmentId],
      references: [benefitEnrollments.id],
    }),
  }),
);

export const benefitClaimsRelations = relations(benefitClaims, ({ one }) => ({
  enrollment: one(benefitEnrollments, {
    fields: [benefitClaims.enrollmentId],
    references: [benefitEnrollments.id],
  }),
  employee: one(employees, {
    fields: [benefitClaims.employeeId],
    references: [employees.id],
    relationName: "benefit_claim_employee",
  }),
  managerDecisionByEmployee: one(employees, {
    fields: [benefitClaims.managerDecisionBy],
    references: [employees.id],
    relationName: "benefit_claim_manager_decision",
  }),
  hrDecisionByEmployee: one(employees, {
    fields: [benefitClaims.hrDecisionBy],
    references: [employees.id],
    relationName: "benefit_claim_hr_decision",
  }),
  paidByEmployee: one(employees, {
    fields: [benefitClaims.paidBy],
    references: [employees.id],
    relationName: "benefit_claim_paid_by",
  }),
}));

export type BenefitPlan = typeof benefitPlans.$inferSelect;
export type NewBenefitPlan = typeof benefitPlans.$inferInsert;
export type BenefitPlanTier = typeof benefitPlanTiers.$inferSelect;
export type NewBenefitPlanTier = typeof benefitPlanTiers.$inferInsert;
export type BenefitEnrollment = typeof benefitEnrollments.$inferSelect;
export type NewBenefitEnrollment = typeof benefitEnrollments.$inferInsert;
export type BenefitDependent = typeof benefitDependents.$inferSelect;
export type NewBenefitDependent = typeof benefitDependents.$inferInsert;
export type BenefitClaim = typeof benefitClaims.$inferSelect;
export type NewBenefitClaim = typeof benefitClaims.$inferInsert;
