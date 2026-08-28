import {
  sqliteTable,
  text,
  integer,
  index,
} from "drizzle-orm/sqlite-core";
import { sql, relations } from "drizzle-orm";
import { employees } from "./employees";

export const MEETING_STATUSES = [
  "scheduled",
  "cancelled",
  "completed",
] as const;
export type MeetingStatus = (typeof MEETING_STATUSES)[number];

export const meetings = sqliteTable(
  "meetings",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),

    title: text("title").notNull(),

    date: text("date").notNull(), // YYYY-MM-DD
    startTime: text("start_time").notNull(), // HH:MM
    endTime: text("end_time").notNull(), // HH:MM

    location: text("location"),
    meetingLink: text("meeting_link"),

    organizerId: text("organizer_id")
      .notNull()
      .references(() => employees.id, { onDelete: "restrict" }),

    notes: text("notes"),

    status: text("status", { enum: MEETING_STATUSES })
      .notNull()
      .default("scheduled"),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    organizerIdx: index("meetings_organizer_idx").on(t.organizerId),
    statusIdx: index("meetings_status_idx").on(t.status),
    dateIdx: index("meetings_date_idx").on(t.date),
    createdIdx: index("meetings_created_idx").on(t.createdAt),
  }),
);

export const meetingsRelations = relations(
  meetings,
  ({ one }) => ({
    organizer: one(employees, {
      fields: [meetings.organizerId],
      references: [employees.id],
      relationName: "meeting_organizer",
    }),
  }),
);
