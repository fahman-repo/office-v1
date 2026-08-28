"use client";

import { DataTable } from "@/components/data-table/data-table";
import {
  createOrderColumns,
  type OrderRow,
} from "@/components/data-table/columns/orders-columns";

export function OrdersDataTable({
  rows,
  canUpdate,
  canDelete,
}: {
  rows: OrderRow[];
  canUpdate: boolean;
  canDelete: boolean;
}) {
  return (
    <DataTable
      columns={createOrderColumns({ canUpdate, canDelete })}
      data={rows}
      searchKey="customerName"
      searchPlaceholder="Search by customer…"
      caption="Customer orders with product, quantity, total, and status."
      columnLabels={{
        orderId: "Order",
        customerName: "Customer",
        productName: "Product",
        quantity: "Qty",
        total: "Total",
        status: "Status",
        createdAt: "Date",
        actions: "Actions",
      }}
      emptyState={{
        title: "No orders yet",
        description:
          "When a customer places an order, it will show up here.",
      }}
    />
  );
}
