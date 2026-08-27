import type { Metadata } from "next";
import { db, schema } from "@/lib/db";
import { desc } from "drizzle-orm";
import { AuditLogsTable } from "@/components/audit-logs/audit-logs-table";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Audit Log",
  description: "History of every change made across the workspace.",
};

const INITIAL_LIMIT = 500;

export default async function AuditLogsPage() {
  const rows = await db
    .select({
      id: schema.auditLogs.id,
      entity: schema.auditLogs.entity,
      entityId: schema.auditLogs.entityId,
      action: schema.auditLogs.action,
      actorId: schema.auditLogs.actorId,
      actorName: schema.auditLogs.actorName,
      actorEmail: schema.auditLogs.actorEmail,
      createdAt: schema.auditLogs.createdAt,
    })
    .from(schema.auditLogs)
    .orderBy(desc(schema.auditLogs.createdAt))
    .limit(INITIAL_LIMIT);

  const entities = Array.from(new Set(rows.map((r) => r.entity))).sort();

  return (
    <div className="enter-up space-y-4">
      <div>
        <h1
          tabIndex={-1}
          className="text-2xl font-semibold tracking-tight focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
        >
          Audit Log
        </h1>
        <p className="text-sm text-muted-foreground">
          Every create, update, and delete across the workspace.
        </p>
      </div>
      <AuditLogsTable initialRows={rows} entityOptions={entities} />
    </div>
  );
}
