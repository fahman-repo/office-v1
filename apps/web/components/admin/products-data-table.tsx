"use client";

import { DataTable } from "@/components/data-table/data-table";
import {
  createProductColumns,
  type ProductRow,
} from "@/components/data-table/columns/products-columns";

export function ProductsDataTable({
  rows,
  canUpdate,
  canDelete,
}: {
  rows: ProductRow[];
  canUpdate: boolean;
  canDelete: boolean;
}) {
  return (
    <DataTable
      columns={createProductColumns({ canUpdate, canDelete })}
      data={rows}
      searchKey="name"
      searchPlaceholder="Search products…"
      caption="Product catalog with price, stock, and status."
      columnLabels={{
        name: "Product",
        category: "Category",
        price: "Price",
        stock: "Stock",
        status: "Status",
        actions: "Actions",
      }}
      emptyState={{
        title: "No products yet",
        description: "Add a product to start building your catalog.",
      }}
    />
  );
}
