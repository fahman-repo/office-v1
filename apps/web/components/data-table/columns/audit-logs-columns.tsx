"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/format";
import type { AuditAction } from "@/lib/audit-types";

export type AuditLogRow = {
  id: string;
  entity: string;
  entityId: string;
  action: AuditAction;
  actorName: string;
  actorEmail: string | null;
  createdAt: Date | string;
};

const actionVariant: Record<
  AuditAction,
  "success" | "warning" | "destructive"
> = {
  create: "success",
  update: "warning",
  delete: "destructive",
};

export const auditLogColumns = ({
  onRowClick,
}: {
  onRowClick?: (id: string) => void;
}): ColumnDef<AuditLogRow>[] => [
  {
    accessorKey: "createdAt",
    header: "When",
    cell: ({ row }) => (
      <span className="tabular-nums text-sm">
        {formatDateTime(row.original.createdAt)}
      </span>
    ),
  },
  {
    accessorKey: "action",
    header: "Action",
    cell: ({ row }) => (
      <Badge
        variant={actionVariant[row.original.action] ?? "secondary"}
        className="capitalize"
      >
        {row.original.action}
      </Badge>
    ),
  },
  {
    accessorKey: "entity",
    header: "Entity",
    cell: ({ row }) => (
      <span className="font-medium capitalize">{row.original.entity}</span>
    ),
  },
  {
    accessorKey: "entityId",
    header: "Record",
    cell: ({ row }) => (
      <span className="font-mono text-xs text-muted-foreground">
        {row.original.entityId.slice(0, 8)}…
      </span>
    ),
  },
  {
    accessorKey: "actorName",
    header: "Actor",
    cell: ({ row }) => (
      <div className="flex flex-col">
        <span className="font-medium">{row.original.actorName}</span>
        {row.original.actorEmail && (
          <span className="text-xs text-muted-foreground">
            {row.original.actorEmail}
          </span>
        )}
      </div>
    ),
  },
];

export function getRowId(row: AuditLogRow): string {
  return row.id;
}
