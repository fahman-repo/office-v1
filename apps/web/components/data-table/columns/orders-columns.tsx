"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatCurrency, formatDate } from "@/lib/format";

export type OrderStatus =
  | "pending"
  | "processing"
  | "completed"
  | "refunded"
  | "cancelled";

export type OrderRow = {
  id: string;
  customerName: string | null;
  productName: string | null;
  quantity: number;
  unitPrice: number;
  total: number;
  status: string;
  createdAt: Date | string;
};

export const statusVariant: Record<
  string,
  "success" | "warning" | "info" | "secondary" | "destructive"
> = {
  completed: "success",
  processing: "info",
  pending: "warning",
  refunded: "secondary",
  cancelled: "destructive",
};

export const ORDER_STATUSES: OrderStatus[] = [
  "pending",
  "processing",
  "completed",
  "refunded",
  "cancelled",
];

export function createOrderColumns({
  canUpdate,
  canDelete,
  onView,
  onStatus,
  onDelete,
}: {
  canUpdate: boolean;
  canDelete: boolean;
  onView: (order: OrderRow) => void;
  onStatus: (order: OrderRow, preset?: OrderStatus) => void;
  onDelete: (order: OrderRow) => void;
}): ColumnDef<OrderRow>[] {
  return [
  {
    accessorKey: "id",
    id: "orderId",
    header: "Order",
    cell: ({ row }) => (
      <span className="font-mono text-xs">
        #{row.original.id.slice(0, 8).toUpperCase()}
      </span>
    ),
  },
  {
    accessorKey: "customerName",
    header: "Customer",
    cell: ({ row }) => row.original.customerName ?? "—",
  },
  {
    accessorKey: "productName",
    header: "Product",
    cell: ({ row }) => row.original.productName ?? "—",
  },
  {
    accessorKey: "quantity",
    header: "Qty",
    cell: ({ row }) => (
      <span className="tabular-nums">{row.original.quantity}</span>
    ),
  },
  {
    accessorKey: "total",
    header: "Total",
    cell: ({ row }) => (
      <span className="font-medium tabular-nums">
        {formatCurrency(row.original.total)}
      </span>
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
    header: "Date",
    cell: ({ row }) => formatDate(row.original.createdAt),
  },
  {
    id: "actions",
    cell: ({ row }) => {
      const order = row.original;
      const orderLabel = `#${order.id.slice(0, 8).toUpperCase()}`;
      const label = order.customerName
        ? `Open menu for order ${orderLabel} from ${order.customerName}`
        : `Open menu for order ${orderLabel}`;
      if (!canUpdate && !canDelete) return null;
      const canRefund =
        canUpdate && order.status !== "refunded" && order.status !== "cancelled";
      const canCancel =
        canUpdate &&
        order.status !== "cancelled" &&
        order.status !== "refunded" &&
        order.status !== "completed";
      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="relative size-8 after:absolute after:-inset-2 after:content-['']"
              aria-label={label}
            >
              <MoreHorizontal aria-hidden="true" className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {canUpdate && (
              <>
                <DropdownMenuItem onClick={() => onView(order)}>
                  View details
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onStatus(order)}>
                  Update status
                </DropdownMenuItem>
                {canRefund && (
                  <DropdownMenuItem
                    onClick={() => onStatus(order, "refunded")}
                  >
                    Refund
                  </DropdownMenuItem>
                )}
                {canCancel && (
                  <DropdownMenuItem
                    onClick={() => onStatus(order, "cancelled")}
                  >
                    Cancel
                  </DropdownMenuItem>
                )}
              </>
            )}
            {canDelete && (
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onClick={() => onDelete(order)}
              >
                Delete
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      );
    },
  },
];
}
