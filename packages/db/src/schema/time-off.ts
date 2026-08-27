import { sqliteTable, text, integer, real, index, uniqueIndex } from "drizzle-orm/sqlite-core";
import { sql, relations } from "drizzle-orm";
import { employees } from "./employees";

export const LEAVE_REQUEST_STATUSES = [
  "pending_manager",
  "pending_hr",
  "approved",
  "rejected",
  "cancelled",
] as const;
export type LeaveRequestStatus = (typeof LEAVE_REQUEST_STATUSES)[number];

export const LEAVE_TYPES = ["annual", "unpaid", "sick"] as const;
export type LeaveType = (typeof LEAVE_TYPES)[number];

export const PERMIT_TYPES = [
  "late_in",
  "early_out",
  "sick",
  "personal",
  "other",
] as const;
export type PermitType = (typeof PERMIT_TYPES)[number];

export const ATTENDANCE_SOURCES = ["self", "manager_correction"] as const;
export type AttendanceSource = (typeof ATTENDANCE_SOURCES)[number];

export const leaveBalances = sqliteTable(
  "leave_balances",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    employeeId: text("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    leaveType: text("leave_type", { enum: LEAVE_TYPES }).notNull(),
    year: integer("year").notNull(),
    quotaDays: real("quota_days").notNull().default(0),
    usedDays: real("used_days").notNull().default(0),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    balanceKey: uniqueIndex("leave_balances_emp_year_type_uq").on(
      t.employeeId,
      t.year,
      t.leaveType,
    ),
    employeeIdx: index("leave_balances_employee_idx").on(t.employeeId),
  }),
);

export const permitRequests = sqliteTable(
  "permit_requests",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    employeeId: text("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    permitDate: integer("permit_date", { mode: "timestamp" }).notNull(),
    type: text("type", { enum: PERMIT_TYPES }).notNull(),
    reason: text("reason"),
    startMinutes: integer("start_minutes"),
    endMinutes: integer("end_minutes"),
    status: text("status", { enum: LEAVE_REQUEST_STATUSES })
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
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    employeeIdx: index("permit_requests_employee_idx").on(
      t.employeeId,
      t.permitDate,
    ),
    statusIdx: index("permit_requests_status_idx").on(t.status),
    managerIdx: index("permit_requests_manager_idx").on(t.managerDecisionBy),
    hrIdx: index("permit_requests_hr_idx").on(t.hrDecisionBy),
  }),
);

export const leaveRequests = sqliteTable(
  "leave_requests",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    employeeId: text("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    leaveType: text("leave_type", { enum: LEAVE_TYPES }).notNull(),
    startDate: integer("start_date", { mode: "timestamp" }).notNull(),
    endDate: integer("end_date", { mode: "timestamp" }).notNull(),
    days: real("days").notNull(),
    reason: text("reason"),
    status: text("status", { enum: LEAVE_REQUEST_STATUSES })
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
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    employeeIdx: index("leave_requests_employee_idx").on(
      t.employeeId,
      t.startDate,
      t.endDate,
    ),
    statusIdx: index("leave_requests_status_idx").on(t.status),
    managerIdx: index("leave_requests_manager_idx").on(t.managerDecisionBy),
    hrIdx: index("leave_requests_hr_idx").on(t.hrDecisionBy),
  }),
);

export const attendanceLogs = sqliteTable(
  "attendance_logs",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    employeeId: text("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    workDate: integer("work_date", { mode: "timestamp" }).notNull(),
    clockIn: integer("clock_in", { mode: "timestamp" }),
    clockOut: integer("clock_out", { mode: "timestamp" }),
    workedMinutes: integer("worked_minutes"),
    source: text("source", { enum: ATTENDANCE_SOURCES })
      .notNull()
      .default("self"),
    notes: text("notes"),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    workDateUq: uniqueIndex("attendance_logs_emp_date_uq").on(
      t.employeeId,
      t.workDate,
    ),
    employeeIdx: index("attendance_logs_employee_idx").on(t.employeeId),
  }),
);

export const leaveBalancesRelations = relations(leaveBalances, ({ one }) => ({
  employee: one(employees, {
    fields: [leaveBalances.employeeId],
    references: [employees.id],
  }),
}));

export const permitRequestsRelations = relations(permitRequests, ({ one }) => ({
  employee: one(employees, {
    fields: [permitRequests.employeeId],
    references: [employees.id],
    relationName: "permit_employee",
  }),
  managerDecisionByEmployee: one(employees, {
    fields: [permitRequests.managerDecisionBy],
    references: [employees.id],
    relationName: "permit_manager_decision",
  }),
  hrDecisionByEmployee: one(employees, {
    fields: [permitRequests.hrDecisionBy],
    references: [employees.id],
    relationName: "permit_hr_decision",
  }),
}));

export const leaveRequestsRelations = relations(leaveRequests, ({ one }) => ({
  employee: one(employees, {
    fields: [leaveRequests.employeeId],
    references: [employees.id],
    relationName: "leave_employee",
  }),
  managerDecisionByEmployee: one(employees, {
    fields: [leaveRequests.managerDecisionBy],
    references: [employees.id],
    relationName: "leave_manager_decision",
  }),
  hrDecisionByEmployee: one(employees, {
    fields: [leaveRequests.hrDecisionBy],
    references: [employees.id],
    relationName: "leave_hr_decision",
  }),
}));

export const attendanceLogsRelations = relations(attendanceLogs, ({ one }) => ({
  employee: one(employees, {
    fields: [attendanceLogs.employeeId],
    references: [employees.id],
  }),
}));

export type LeaveBalance = typeof leaveBalances.$inferSelect;
export type NewLeaveBalance = typeof leaveBalances.$inferInsert;
export type PermitRequest = typeof permitRequests.$inferSelect;
export type NewPermitRequest = typeof permitRequests.$inferInsert;
export type LeaveRequest = typeof leaveRequests.$inferSelect;
export type NewLeaveRequest = typeof leaveRequests.$inferInsert;
export type AttendanceLog = typeof attendanceLogs.$inferSelect;
export type NewAttendanceLog = typeof attendanceLogs.$inferInsert;
