"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/data-table/data-table";
import { formatDateTime, formatNumber } from "@/lib/format";

export type StockMovementRow = {
  id: string;
  productName: string;
  productSku: string;
  delta: number;
  type: string;
  referenceType: string | null;
  referenceId: string | null;
  notes: string | null;
  actorName: string;
  createdAt: Date | string;
};

const typeVariant: Record<
  string,
  "success" | "warning" | "secondary" | "destructive"
> = {
  purchase: "success",
  sale: "secondary",
  adjustment: "warning",
  return: "success",
  cancel: "destructive",
};

const columns: ColumnDef<StockMovementRow>[] = [
  {
    accessorKey: "createdAt",
    header: "Date",
    cell: ({ row }) => (
      <span className="whitespace-nowrap text-sm">
        {formatDateTime(row.original.createdAt)}
      </span>
    ),
  },
  {
    accessorKey: "productName",
    header: "Product",
    cell: ({ row }) => (
      <div className="flex flex-col">
        <span className="font-medium">{row.original.productName}</span>
        <span className="text-xs text-muted-foreground">
          {row.original.productSku}
        </span>
      </div>
    ),
  },
  {
    accessorKey: "delta",
    header: "Change",
    cell: ({ row }) => {
      const delta = row.original.delta;
      return (
        <span
          className={`font-medium tabular-nums ${
            delta > 0 ? "text-emerald-600" : "text-destructive"
          }`}
        >
          {delta > 0 ? "+" : ""}
          {formatNumber(delta)}
        </span>
      );
    },
  },
  {
    accessorKey: "type",
    header: "Type",
    cell: ({ row }) => (
      <Badge variant={typeVariant[row.original.type] ?? "secondary"} className="capitalize">
        {row.original.type}
      </Badge>
    ),
  },
  {
    id: "reference",
    header: "Reference",
    cell: ({ row }) =>
      row.original.referenceType ? (
        <span className="text-xs text-muted-foreground">
          {row.original.referenceType}
          {row.original.referenceId
            ? ` · ${row.original.referenceId.slice(0, 8)}…`
            : ""}
        </span>
      ) : (
        <span className="text-xs text-muted-foreground">—</span>
      ),
  },
  {
    accessorKey: "actorName",
    header: "By",
  },
  {
    accessorKey: "notes",
    header: "Notes",
    cell: ({ row }) =>
      row.original.notes ? (
        <span className="text-sm">{row.original.notes}</span>
      ) : (
        <span className="text-xs text-muted-foreground">—</span>
      ),
  },
];

export function StockMovementsTable({ rows }: { rows: StockMovementRow[] }) {
  return (
    <DataTable
      columns={columns}
      data={rows}
      searchKey="productName"
      searchPlaceholder="Search movements…"
      caption="Recent stock movements"
      emptyState={{
        title: "No movements yet",
        description: "Stock changes from orders and adjustments will appear here.",
      }}
    />
  );
}
