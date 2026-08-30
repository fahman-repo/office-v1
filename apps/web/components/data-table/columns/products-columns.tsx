"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { RowActions, type RowActionItem } from "@/components/data-table/row-actions";
import { formatCurrency, formatNumber } from "@/lib/format";

export type ProductRow = {
  id: string;
  name: string;
  sku: string;
  description: string | null;
  category: string | null;
  price: number;
  stock: number;
  minStock: number;
  status: string;
  createdAt: Date | string;
};

const statusVariant: Record<string, "success" | "secondary" | "warning"> = {
  active: "success",
  draft: "warning",
  archived: "secondary",
};

export function createProductColumns(
  handlers: {
    onEdit: (row: ProductRow) => void;
    onDuplicate: (row: ProductRow) => void;
    onArchive: (row: ProductRow) => void;
    onDelete: (row: ProductRow) => void;
  },
  permissions: { canUpdate: boolean; canDelete: boolean },
): ColumnDef<ProductRow>[] {
  return [
    {
      accessorKey: "name",
      header: "Product",
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span className="font-medium">{row.original.name}</span>
          <span className="text-xs text-muted-foreground">{row.original.sku}</span>
        </div>
      ),
    },
    {
      accessorKey: "category",
      header: "Category",
      cell: ({ row }) =>
        row.original.category ? (
          row.original.category
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
    {
      accessorKey: "price",
      header: "Price",
      cell: ({ row }) => (
        <span className="font-medium tabular-nums">
          {formatCurrency(row.original.price)}
        </span>
      ),
    },
    {
      accessorKey: "stock",
      header: "Stock",
      cell: ({ row }) => {
        const { stock, minStock } = row.original;
        const isLow = stock <= minStock;
        return (
          <div className="flex items-center gap-2">
            <span className="tabular-nums">{formatNumber(stock)}</span>
            {isLow && (
              <Badge variant="warning" className="text-xs">
                Low stock
              </Badge>
            )}
          </div>
        );
      },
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
      id: "actions",
      cell: ({ row }) => {
        if (!permissions.canUpdate && !permissions.canDelete) return null;
        const product = row.original;
        const items: RowActionItem[] = [];
        if (permissions.canUpdate) {
          items.push(
            { kind: "item", label: "Edit", onSelect: () => handlers.onEdit(product) },
            {
              kind: "item",
              label: "Duplicate",
              onSelect: () => handlers.onDuplicate(product),
            },
            {
              kind: "item",
              label: product.status === "archived" ? "Set active" : "Archive",
              onSelect: () => handlers.onArchive(product),
            },
          );
        }
        if (permissions.canDelete) {
          if (items.length > 0) items.push({ kind: "separator" });
          items.push({
            kind: "item",
            label: "Delete",
            destructive: true,
            onSelect: () => handlers.onDelete(product),
          });
        }
        return <RowActions label={`Open menu for ${product.name}`} items={items} />;
      },
    },
  ];
}
