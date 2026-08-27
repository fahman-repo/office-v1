import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core";
import { sql, relations } from "drizzle-orm";

export const CAR_STATUSES = [
  "available",
  "in_use",
  "maintenance",
  "retired",
] as const;
export type CarStatus = (typeof CAR_STATUSES)[number];

export const CAR_FUEL_TYPES = [
  "gasoline",
  "diesel",
  "electric",
  "hybrid",
] as const;
export type CarFuelType = (typeof CAR_FUEL_TYPES)[number];

export const cars = sqliteTable(
  "cars",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),

    plateNumber: text("plate_number").notNull().unique(),
    name: text("name").notNull(),

    make: text("make"),
    model: text("model"),
    year: integer("year"),

    capacity: integer("capacity").notNull().default(4),
    fuelType: text("fuel_type", { enum: CAR_FUEL_TYPES }).notNull().default("gasoline"),
    status: text("status", { enum: CAR_STATUSES }).notNull().default("available"),

    notes: text("notes"),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    plateIdx: index("cars_plate_idx").on(t.plateNumber),
    statusIdx: index("cars_status_idx").on(t.status),
  }),
);

export const carsRelations = relations(cars, () => ({}));

export type Car = typeof cars.$inferSelect;
export type NewCar = typeof cars.$inferInsert;
