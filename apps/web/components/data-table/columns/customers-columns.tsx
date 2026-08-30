"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { RowActions, type RowActionItem } from "@/components/data-table/row-actions";
import { formatDate } from "@/lib/format";

export type CustomerRow = {
  id: string;
  name: string;
  email: string;
  company: string | null;
  phone: string | null;
  status: string;
  createdAt: Date | string;
};

const statusVariant: Record<string, "success" | "secondary" | "destructive"> = {
  active: "success",
  inactive: "secondary",
  churned: "destructive",
};

export function createCustomerColumns(
  handlers: {
    onEdit: (row: CustomerRow) => void;
    onDelete: (row: CustomerRow) => void;
  },
  permissions: { canUpdate: boolean; canDelete: boolean },
): ColumnDef<CustomerRow>[] {
  return [
    {
      accessorKey: "name",
      header: "Name",
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span className="font-medium">{row.original.name}</span>
          {row.original.company && (
            <span className="text-xs text-muted-foreground">
              {row.original.company}
            </span>
          )}
        </div>
      ),
    },
    { accessorKey: "email", header: "Email" },
    {
      accessorKey: "phone",
      header: "Phone",
      cell: ({ row }) =>
        row.original.phone ? (
          row.original.phone
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => (
        <Badge
          variant={statusVariant[row.original.status] ?? "secondary"}
          className="capitalize"
        >
          {row.original.status}
        </Badge>
      ),
    },
    {
      accessorKey: "createdAt",
      header: "Joined",
      cell: ({ row }) => formatDate(row.original.createdAt),
    },
    {
      id: "actions",
      cell: ({ row }) => {
        if (!permissions.canUpdate && !permissions.canDelete) return null;
        const r = row.original;
        const items: RowActionItem[] = [];
        if (permissions.canUpdate) {
          items.push({ kind: "item", label: "Edit", onSelect: () => handlers.onEdit(r) });
        }
        if (permissions.canDelete) {
          if (items.length > 0) items.push({ kind: "separator" });
          items.push({
            kind: "item",
            label: "Delete",
            destructive: true,
            onSelect: () => handlers.onDelete(r),
          });
        }
        return <RowActions label={`Open menu for ${r.name}`} items={items} />;
      },
    },
  ];
}

export const customerColumns: ColumnDef<CustomerRow>[] = createCustomerColumns(
  { onEdit: () => {}, onDelete: () => {} },
  { canUpdate: true, canDelete: true },
);
