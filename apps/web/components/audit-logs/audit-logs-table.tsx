"use client";

import * as React from "react";
import { DataTable } from "@/components/data-table/data-table";
import {
  auditLogColumns,
  type AuditLogRow,
} from "@/components/data-table/columns/audit-logs-columns";
import { AuditLogFilters } from "@/components/audit-logs/audit-log-filters";
import { AuditLogDetailDialog } from "@/components/audit-logs/audit-log-detail-dialog";
import type { AuditAction } from "@/lib/audit-types";

type InitialRow = {
  id: string;
  entity: string;
  entityId: string;
  action: AuditAction;
  actorId: string | null;
  actorName: string;
  actorEmail: string | null;
  createdAt: Date | string;
};

export function AuditLogsTable({
  initialRows,
  entityOptions,
}: {
  initialRows: InitialRow[];
  entityOptions: string[];
}) {
  const [entity, setEntity] = React.useState("");
  const [action, setAction] = React.useState<"" | AuditAction>("");
  const [actor, setActor] = React.useState("");
  const [dateFrom, setDateFrom] = React.useState("");
  const [dateTo, setDateTo] = React.useState("");
  const [selectedId, setSelectedId] = React.useState<string | null>(null);

  const filtered = React.useMemo<AuditLogRow[]>(() => {
    return initialRows
      .filter((r) => {
        if (entity && r.entity !== entity) return false;
        if (action && r.action !== action) return false;
        if (
          actor &&
          !r.actorName.toLowerCase().includes(actor.toLowerCase())
        )
          return false;
        if (dateFrom) {
          const t = new Date(r.createdAt).getTime();
          if (t < new Date(dateFrom).getTime()) return false;
        }
        if (dateTo) {
          const t = new Date(r.createdAt).getTime();
          const end = new Date(dateTo).getTime() + 24 * 60 * 60 * 1000 - 1;
          if (t > end) return false;
        }
        return true;
      })
      .map<AuditLogRow>((r) => ({
        id: r.id,
        entity: r.entity,
        entityId: r.entityId,
        action: r.action,
        actorName: r.actorName,
        actorEmail: r.actorEmail,
        createdAt: r.createdAt,
      }));
  }, [initialRows, entity, action, actor, dateFrom, dateTo]);

  return (
    <>
      <AuditLogFilters
        entity={entity}
        action={action}
        actor={actor}
        dateFrom={dateFrom}
        dateTo={dateTo}
        entityOptions={entityOptions}
        onEntityChange={setEntity}
        onActionChange={setAction}
        onActorChange={setActor}
        onDateFromChange={setDateFrom}
        onDateToChange={setDateTo}
        onReset={() => {
          setEntity("");
          setAction("");
          setActor("");
          setDateFrom("");
          setDateTo("");
        }}
      />
      <DataTable
        columns={auditLogColumns({})}
        data={filtered}
        searchKey="actorName"
        searchPlaceholder="Search by actor…"
        caption="Every create, update, and delete performed in the workspace."
        columnLabels={{
          createdAt: "When",
          entity: "Entity",
          entityId: "Record",
          action: "Action",
          actorName: "Actor",
        }}
        emptyState={{
          title: "No activity yet",
          description:
            "Changes will appear here as people create, update, or delete records.",
        }}
        onRowClick={(row) => setSelectedId(row.id)}
      />
      <AuditLogDetailDialog
        id={selectedId}
        open={selectedId !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null);
        }}
      />
    </>
  );
}
