import { sqliteTable, text, integer, real, index } from "drizzle-orm/sqlite-core";
import { sql, relations } from "drizzle-orm";
import { employees } from "./employees";

export const BUSINESS_TRIP_STATUSES = [
  "draft",
  "pending_manager",
  "pending_hr",
  "approved",
  "rejected",
  "cancelled",
] as const;
export type BusinessTripStatus = (typeof BUSINESS_TRIP_STATUSES)[number];

export const TRANSPORT_TYPES = [
  "plane",
  "train",
  "car",
  "bus",
  "ship",
  "other",
] as const;
export type TransportType = (typeof TRANSPORT_TYPES)[number];

export const ACCOMMODATION_OPTIONS = [
  "hotel",
  "guesthouse",
  "relative",
  "none",
] as const;
export type AccommodationOption = (typeof ACCOMMODATION_OPTIONS)[number];

export const businessTrips = sqliteTable(
  "business_trips",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),

    employeeId: text("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "restrict" }),

    destination: text("destination").notNull(),
    purpose: text("purpose").notNull(),
    startDate: integer("start_date", { mode: "timestamp" }).notNull(),
    endDate: integer("end_date", { mode: "timestamp" }).notNull(),
    estimatedBudget: real("estimated_budget").notNull(),
    currency: text("currency").notNull().default("IDR"),

    transportType: text("transport_type", { enum: TRANSPORT_TYPES }).notNull(),
    accommodation: text("accommodation", { enum: ACCOMMODATION_OPTIONS }).notNull(),
    cashAdvanceRequested: integer("cash_advance_requested", {
      mode: "boolean",
    })
      .notNull()
      .default(false),
    cashAdvanceAmount: real("cash_advance_amount"),
    notes: text("notes"),

    status: text("status", { enum: BUSINESS_TRIP_STATUSES })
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
    employeeIdx: index("business_trips_employee_idx").on(t.employeeId),
    statusIdx: index("business_trips_status_idx").on(t.status),
    startDateIdx: index("business_trips_start_date_idx").on(t.startDate),
    createdIdx: index("business_trips_created_idx").on(t.createdAt),
    managerIdx: index("business_trips_manager_idx").on(t.managerDecisionBy),
    hrIdx: index("business_trips_hr_idx").on(t.hrDecisionBy),
  }),
);

export const businessTripsRelations = relations(businessTrips, ({ one }) => ({
  employee: one(employees, {
    fields: [businessTrips.employeeId],
    references: [employees.id],
    relationName: "bt_employee",
  }),
  managerDecisionByEmployee: one(employees, {
    fields: [businessTrips.managerDecisionBy],
    references: [employees.id],
    relationName: "bt_manager_decision",
  }),
  hrDecisionByEmployee: one(employees, {
    fields: [businessTrips.hrDecisionBy],
    references: [employees.id],
    relationName: "bt_hr_decision",
  }),
}));

export type BusinessTrip = typeof businessTrips.$inferSelect;
export type NewBusinessTrip = typeof businessTrips.$inferInsert;
