"use client";

import * as React from "react";
import { DataTable } from "@/components/data-table/data-table";
import {
  createInventoryColumns,
  type InventoryRow,
} from "@/components/inventory/inventory-columns";
import {
  AdjustStockDialog,
  type InventoryProduct,
} from "@/components/inventory/adjust-stock-dialog";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

export function InventoryDataTable({
  rows,
  canUpdate,
}: {
  rows: InventoryRow[];
  canUpdate: boolean;
}) {
  const [adjustFor, setAdjustFor] = React.useState<InventoryRow | null>(null);
  const [adjustOpen, setAdjustOpen] = React.useState(false);

  const products: InventoryProduct[] = rows.map((r) => ({
    id: r.id,
    name: r.name,
    sku: r.sku,
    stock: r.stock,
  }));

  function handleAdjust(row: InventoryRow) {
    setAdjustFor(row);
    setAdjustOpen(true);
  }

  function handleOpenChange(next: boolean) {
    setAdjustOpen(next);
    if (!next) setAdjustFor(null);
  }

  const columns = createInventoryColumns({
    onAdjust: handleAdjust,
    canUpdate,
  });

  return (
    <>
      <DataTable
        columns={columns}
        data={rows}
        searchKey="name"
        searchPlaceholder="Search products…"
        caption="Current stock levels per product"
        emptyState={{
          title: "No products",
          description: "Add products to start tracking stock.",
        }}
      />
      {canUpdate && (
        <AdjustStockDialog
          products={products}
          initialProductId={adjustFor?.id}
          open={adjustOpen}
          onOpenChange={handleOpenChange}
        />
      )}
    </>
  );
}

export function NewAdjustStockButton({ products }: { products: InventoryProduct[] }) {
  return (
    <AdjustStockDialog
      products={products}
      trigger={
        <Button>
          <Plus className="size-4" />
          Adjust stock
        </Button>
      }
    />
  );
}
