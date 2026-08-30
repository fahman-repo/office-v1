"use client";

import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { statusVariant, type OrderRow } from "@/components/data-table/columns/orders-columns";
import { formatCurrency, formatDateTime } from "@/lib/format";

export function OrderDetailsDialog({
  order,
  open,
  onOpenChange,
}: {
  order: OrderRow | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Order #{order?.id.slice(0, 8).toUpperCase() ?? ""}
          </DialogTitle>
          <DialogDescription>
            Full details for this order.
          </DialogDescription>
        </DialogHeader>
        {order && (
          <dl className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted-foreground">Customer</dt>
              <dd className="font-medium">{order.customerName ?? "—"}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted-foreground">Product</dt>
              <dd className="font-medium">{order.productName ?? "—"}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted-foreground">Quantity</dt>
              <dd className="font-medium tabular-nums">{order.quantity}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted-foreground">Unit price</dt>
              <dd className="font-medium tabular-nums">
                {formatCurrency(order.unitPrice)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted-foreground">Total</dt>
              <dd className="font-medium tabular-nums">
                {formatCurrency(order.total)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted-foreground">Status</dt>
              <dd>
                <Badge
                  variant={statusVariant[order.status] ?? "secondary"}
                  className="capitalize"
                >
                  {order.status}
                </Badge>
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted-foreground">Created</dt>
              <dd className="font-medium">{formatDateTime(order.createdAt)}</dd>
            </div>
          </dl>
        )}
      </DialogContent>
    </Dialog>
  );
}
