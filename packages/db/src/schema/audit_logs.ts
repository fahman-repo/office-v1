import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core";
import { sql, relations } from "drizzle-orm";

export const auditLogs = sqliteTable(
  "audit_logs",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),

    entity: text("entity").notNull(),
    entityId: text("entity_id").notNull(),

    action: text("action", { enum: ["create", "update", "delete"] }).notNull(),

    oldValues: text("old_values", { mode: "json" }).$type<
      Record<string, unknown> | null
    >(),
    newValues: text("new_values", { mode: "json" }).$type<
      Record<string, unknown> | null
    >(),

    actorId: text("actor_id"),
    actorName: text("actor_name").notNull(),
    actorEmail: text("actor_email"),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    entityIdx: index("audit_logs_entity_idx").on(
      t.entity,
      t.entityId,
      t.createdAt,
    ),
    actorIdx: index("audit_logs_actor_idx").on(t.actorId, t.createdAt),
    actionIdx: index("audit_logs_action_idx").on(t.action, t.createdAt),
    createdIdx: index("audit_logs_created_idx").on(t.createdAt),
  }),
);

export const auditLogsRelations = relations(auditLogs, () => ({}));

export type AuditLog = typeof auditLogs.$inferSelect;
export type NewAuditLog = typeof auditLogs.$inferInsert;
