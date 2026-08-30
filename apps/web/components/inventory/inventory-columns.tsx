"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { RowActions, type RowActionItem } from "@/components/data-table/row-actions";
import { formatCurrency, formatNumber } from "@/lib/format";

export type InventoryRow = {
  id: string;
  name: string;
  sku: string;
  category: string | null;
  price: number;
  stock: number;
  minStock: number;
  isLowStock: boolean;
  status: string;
};

export function createInventoryColumns(handlers: {
  onAdjust: (row: InventoryRow) => void;
  canUpdate: boolean;
}): ColumnDef<InventoryRow>[] {
  const columns: ColumnDef<InventoryRow>[] = [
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
      accessorKey: "stock",
      header: "Stock",
      cell: ({ row }) => {
        const { stock, isLowStock } = row.original;
        return (
          <div className="flex items-center gap-2">
            <span className="font-medium tabular-nums">{formatNumber(stock)}</span>
            {isLowStock && (
              <Badge variant="warning" className="text-xs">
                Low stock
              </Badge>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: "minStock",
      header: "Min. stock",
      cell: ({ row }) => (
        <span className="tabular-nums text-muted-foreground">
          {formatNumber(row.original.minStock)}
        </span>
      ),
    },
    {
      accessorKey: "price",
      header: "Price",
      cell: ({ row }) => (
        <span className="tabular-nums">{formatCurrency(row.original.price)}</span>
      ),
    },
  ];

  if (handlers.canUpdate) {
    columns.push({
      id: "actions",
      cell: ({ row }) => {
        const product = row.original;
        const items: RowActionItem[] = [
          {
            kind: "item",
            label: "Adjust stock",
            onSelect: () => handlers.onAdjust(product),
          },
        ];
        return <RowActions label={`Open menu for ${product.name}`} items={items} />;
      },
    });
  }

  return columns;
}
