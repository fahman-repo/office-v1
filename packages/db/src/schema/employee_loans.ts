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

export const LOAN_STATUSES = [
  "pending_manager",
  "pending_hr",
  "approved",
  "rejected",
  "cancelled",
  "completed",
] as const;
export type LoanStatus = (typeof LOAN_STATUSES)[number];

export const LOAN_PAYMENT_STATUSES = ["scheduled", "paid"] as const;
export type LoanPaymentStatus = (typeof LOAN_PAYMENT_STATUSES)[number];

export const employeeLoans = sqliteTable(
  "employee_loans",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),

    employeeId: text("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "restrict" }),

    purpose: text("purpose").notNull(),
    notes: text("notes"),

    principalAmount: real("principal_amount").notNull(),
    annualInterestRate: real("annual_interest_rate").notNull().default(0),
    termMonths: integer("term_months").notNull(),
    installmentAmount: real("installment_amount").notNull().default(0),
    disbursementDate: integer("disbursement_date", { mode: "timestamp" }),
    currency: text("currency").notNull().default("IDR"),

    status: text("status", { enum: LOAN_STATUSES })
      .notNull()
      .default("pending_manager"),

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
    employeeIdx: index("employee_loans_employee_idx").on(t.employeeId),
    statusIdx: index("employee_loans_status_idx").on(t.status),
    createdIdx: index("employee_loans_created_idx").on(t.createdAt),
    managerIdx: index("employee_loans_manager_idx").on(t.managerDecisionBy),
    hrIdx: index("employee_loans_hr_idx").on(t.hrDecisionBy),
  }),
);

export const loanPayments = sqliteTable(
  "loan_payments",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),

    loanId: text("loan_id")
      .notNull()
      .references(() => employeeLoans.id, { onDelete: "cascade" }),
    employeeId: text("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "restrict" }),

    installmentNo: integer("installment_no").notNull(),
    amount: real("amount").notNull(),
    currency: text("currency").notNull().default("IDR"),

    status: text("status", { enum: LOAN_PAYMENT_STATUSES })
      .notNull()
      .default("scheduled"),

    paidAt: integer("paid_at", { mode: "timestamp" }),
    paidBy: text("paid_by").references(() => employees.id, {
      onDelete: "set null",
    }),
    paymentReference: text("payment_reference"),
    notes: text("notes"),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    loanIdx: index("loan_payments_loan_idx").on(t.loanId),
    employeeIdx: index("loan_payments_employee_idx").on(t.employeeId),
    statusIdx: index("loan_payments_status_idx").on(t.status),
    paidByIdx: index("loan_payments_paid_by_idx").on(t.paidBy),
    uniqLoanInstallment: uniqueIndex("loan_payments_loan_installment_uq").on(
      t.loanId,
      t.installmentNo,
    ),
  }),
);

export const employeeLoansRelations = relations(
  employeeLoans,
  ({ one, many }) => ({
    employee: one(employees, {
      fields: [employeeLoans.employeeId],
      references: [employees.id],
      relationName: "loan_employee",
    }),
    managerDecisionByEmployee: one(employees, {
      fields: [employeeLoans.managerDecisionBy],
      references: [employees.id],
      relationName: "loan_manager_decision",
    }),
    hrDecisionByEmployee: one(employees, {
      fields: [employeeLoans.hrDecisionBy],
      references: [employees.id],
      relationName: "loan_hr_decision",
    }),
    payments: many(loanPayments),
  }),
);

export const loanPaymentsRelations = relations(loanPayments, ({ one }) => ({
  loan: one(employeeLoans, {
    fields: [loanPayments.loanId],
    references: [employeeLoans.id],
  }),
  employee: one(employees, {
    fields: [loanPayments.employeeId],
    references: [employees.id],
    relationName: "loan_payment_employee",
  }),
  paidByEmployee: one(employees, {
    fields: [loanPayments.paidBy],
    references: [employees.id],
    relationName: "loan_payment_paid_by",
  }),
}));

export type EmployeeLoan = typeof employeeLoans.$inferSelect;
export type NewEmployeeLoan = typeof employeeLoans.$inferInsert;
export type LoanPayment = typeof loanPayments.$inferSelect;
export type NewLoanPayment = typeof loanPayments.$inferInsert;