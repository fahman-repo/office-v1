"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { RowActions, type RowActionItem } from "@/components/data-table/row-actions";
import { formatDate } from "@/lib/format";

export type CustomerRow = {
  id: string;
  name: string;
  email: string;
  company: string | null;
  status: string;
  createdAt: Date | string;
};

const statusVariant: Record<string, "success" | "secondary" | "destructive"> = {
  active: "success",
  inactive: "secondary",
  churned: "destructive",
};

function customerActions(
  customer: CustomerRow,
  canUpdate: boolean,
  canDelete: boolean,
): RowActionItem[] {
  const items: RowActionItem[] = [];
  if (canUpdate) {
    items.push(
      {
        kind: "item",
        label: "Edit",
        onSelect: () =>
          toast.info("Coming soon", {
            description: `Editing ${customer.name} is not wired up yet.`,
          }),
      },
      {
        kind: "item",
        label: "View orders",
        onSelect: () =>
          toast.info("Coming soon", {
            description: `Order history for ${customer.name} will open here.`,
          }),
      },
    );
  }
  if (canDelete) {
    if (items.length > 0) items.push({ kind: "separator" });
    items.push({
      kind: "item",
      label: "Delete",
      destructive: true,
      onSelect: () =>
        toast.warning("Delete is not wired up yet", {
          description: `${customer.name} is still here — this is a preview action.`,
        }),
    });
  }
  return items;
}

export function createCustomerColumns(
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
        const items = customerActions(row.original, permissions.canUpdate, permissions.canDelete);
        if (items.length === 0) return null;
        return (
          <RowActions
            label={`Open menu for ${row.original.name}`}
            items={items}
          />
        );
      },
    },
  ];
}

export const customerColumns: ColumnDef<CustomerRow>[] = createCustomerColumns({
  canUpdate: true,
  canDelete: true,
});
