"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { DataTable } from "@/components/data-table/data-table";
import {
  createOrderColumns,
  type OrderRow,
  type OrderStatus,
} from "@/components/data-table/columns/orders-columns";
import { OrderDetailsDialog } from "@/components/admin/order-details-dialog";
import { OrderStatusDialog } from "@/components/admin/order-status-dialog";

export function OrdersDataTable({
  rows,
  canUpdate,
  canDelete,
}: {
  rows: OrderRow[];
  canUpdate: boolean;
  canDelete: boolean;
}) {
  const router = useRouter();
  const [detailsTarget, setDetailsTarget] = React.useState<OrderRow | null>(
    null,
  );
  const [statusTarget, setStatusTarget] = React.useState<{
    order: OrderRow;
    preset?: OrderStatus;
    seq: number;
  } | null>(null);

  const openStatus = React.useCallback(
    (order: OrderRow, preset?: OrderStatus) => {
      setStatusTarget((prev) => ({
        order,
        preset,
        seq: (prev?.seq ?? 0) + 1,
      }));
    },
    [],
  );

  const handleDelete = React.useCallback(
    async (row: OrderRow) => {
      const label = `#${row.id.slice(0, 8).toUpperCase()}`;
      if (
        !window.confirm(
          `Delete order ${label}? This cannot be undone.`,
        )
      )
        return;
      try {
        const res = await fetch(`/api/orders/${row.id}`, {
          method: "DELETE",
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error ?? "Request failed");
        }
        toast.success("Order deleted", { description: label });
        router.refresh();
      } catch (err) {
        toast.error("Delete failed", {
          description: err instanceof Error ? err.message : "Unknown error",
        });
      }
    },
    [router],
  );

  const handleStatus = React.useCallback(
    async (row: OrderRow, status: OrderStatus) => {
      const label = `#${row.id.slice(0, 8).toUpperCase()}`;
      try {
        const res = await fetch(`/api/orders/${row.id}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ status }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(
            data?.error?.formErrors?.[0] ?? data.error ?? "Request failed",
          );
        }
        toast.success("Status updated", {
          description: `${label} is now ${status}.`,
        });
        router.refresh();
      } catch (err) {
        toast.error("Could not update status", {
          description: err instanceof Error ? err.message : "Unknown error",
        });
      }
    },
    [router],
  );

  const columns = React.useMemo(
    () =>
      createOrderColumns({
        canUpdate,
        canDelete,
        onView: setDetailsTarget,
        onStatus: openStatus,
        onDelete: handleDelete,
      }),
    [canUpdate, canDelete, handleDelete, openStatus],
  );

  return (
    <>
      <DataTable
        columns={columns}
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
      <OrderDetailsDialog
        order={detailsTarget}
        open={!!detailsTarget}
        onOpenChange={(open) => !open && setDetailsTarget(null)}
      />
      <OrderStatusDialog
        key={statusTarget?.seq ?? "closed"}
        order={statusTarget?.order ?? null}
        preset={statusTarget?.preset}
        open={!!statusTarget}
        onOpenChange={(open) => !open && setStatusTarget(null)}
        onSubmit={handleStatus}
      />
    </>
  );
}
