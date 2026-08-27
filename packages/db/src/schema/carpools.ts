import {
  sqliteTable,
  text,
  integer,
  real,
  index,
  type AnySQLiteColumn,
} from "drizzle-orm/sqlite-core";
import { sql, relations } from "drizzle-orm";
import { employees } from "./employees";
import { cars } from "./cars";

export const CARPOOL_STATUSES = [
  "draft",
  "pending_manager",
  "pending_ops",
  "approved",
  "rejected",
  "cancelled",
  "dispatched",
  "completed",
] as const;
export type CarpoolStatus = (typeof CARPOOL_STATUSES)[number];

export const CARPOOL_MODES = [
  "with_driver",
  "self_drive",
  "ride_hailing",
] as const;
export type CarpoolMode = (typeof CARPOOL_MODES)[number];

export const CARPOOL_PURPOSES = [
  "client_visit",
  "office_errand",
  "airport_transfer",
  "event",
  "other",
] as const;
export type CarpoolPurpose = (typeof CARPOOL_PURPOSES)[number];

export const carpoolRequests = sqliteTable(
  "carpool_requests",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),

    requesterId: text("requester_id")
      .notNull()
      .references(() => employees.id, { onDelete: "restrict" }),

    purpose: text("purpose", { enum: CARPOOL_PURPOSES }).notNull(),
    customPurpose: text("custom_purpose"),

    pickupLocation: text("pickup_location").notNull(),
    dropoffLocation: text("dropoff_location").notNull(),
    pickupAt: integer("pickup_at", { mode: "timestamp" }).notNull(),

    passengerCount: integer("passenger_count").notNull().default(1),

    mode: text("mode", { enum: CARPOOL_MODES }).notNull().default("with_driver"),

    fallbackToRideHailing: integer("fallback_to_ride_hailing", {
      mode: "boolean",
    })
      .notNull()
      .default(false),
    estimatedRideHailingCost: real("estimated_ride_hailing_cost"),
    currency: text("currency").notNull().default("IDR"),

    driverLicenseNumber: text("driver_license_number"),

    notes: text("notes"),

    status: text("status", { enum: CARPOOL_STATUSES })
      .notNull()
      .default("draft"),

    assignedCarId: text("assigned_car_id").references(
      (): AnySQLiteColumn => cars.id,
      { onDelete: "set null" },
    ),
    assignedDriverId: text("assigned_driver_id").references(
      () => employees.id,
      { onDelete: "set null" },
    ),
    dispatchedAt: integer("dispatched_at", { mode: "timestamp" }),
    dispatchedById: text("dispatched_by_id").references(() => employees.id, {
      onDelete: "set null",
    }),

    completedAt: integer("completed_at", { mode: "timestamp" }),
    actualReturnAt: integer("actual_return_at", { mode: "timestamp" }),
    completionNotes: text("completion_notes"),

    managerDecisionBy: text("manager_decision_by").references(
      () => employees.id,
      { onDelete: "set null" },
    ),
    managerDecisionAt: integer("manager_decision_at", { mode: "timestamp" }),
    managerComment: text("manager_comment"),

    opsDecisionBy: text("ops_decision_by").references(() => employees.id, {
      onDelete: "set null",
    }),
    opsDecisionAt: integer("ops_decision_at", { mode: "timestamp" }),
    opsComment: text("ops_comment"),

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
    requesterIdx: index("carpool_requests_requester_idx").on(t.requesterId),
    statusIdx: index("carpool_requests_status_idx").on(t.status),
    pickupAtIdx: index("carpool_requests_pickup_at_idx").on(t.pickupAt),
    managerIdx: index("carpool_requests_manager_idx").on(t.managerDecisionBy),
    opsIdx: index("carpool_requests_ops_idx").on(t.opsDecisionBy),
    assignedCarIdx: index("carpool_requests_assigned_car_idx").on(t.assignedCarId),
    assignedDriverIdx: index("carpool_requests_assigned_driver_idx").on(t.assignedDriverId),
    createdIdx: index("carpool_requests_created_idx").on(t.createdAt),
  }),
);

export const carpoolRequestsRelations = relations(
  carpoolRequests,
  ({ one }) => ({
    requester: one(employees, {
      fields: [carpoolRequests.requesterId],
      references: [employees.id],
      relationName: "carpool_requester",
    }),
    managerDecider: one(employees, {
      fields: [carpoolRequests.managerDecisionBy],
      references: [employees.id],
      relationName: "carpool_manager_decision",
    }),
    opsDecider: one(employees, {
      fields: [carpoolRequests.opsDecisionBy],
      references: [employees.id],
      relationName: "carpool_ops_decision",
    }),
    assignedCar: one(cars, {
      fields: [carpoolRequests.assignedCarId],
      references: [cars.id],
    }),
    assignedDriver: one(employees, {
      fields: [carpoolRequests.assignedDriverId],
      references: [employees.id],
      relationName: "carpool_assigned_driver",
    }),
    dispatcher: one(employees, {
      fields: [carpoolRequests.dispatchedById],
      references: [employees.id],
      relationName: "carpool_dispatcher",
    }),
  }),
);

export type CarpoolRequest = typeof carpoolRequests.$inferSelect;
export type NewCarpoolRequest = typeof carpoolRequests.$inferInsert;
