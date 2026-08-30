"use client";

import * as React from "react";
import { Spinner } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ORDER_STATUSES,
  type OrderRow,
  type OrderStatus,
} from "@/components/data-table/columns/orders-columns";

export function OrderStatusDialog({
  order,
  preset,
  open,
  onOpenChange,
  onSubmit,
}: {
  order: OrderRow | null;
  preset?: OrderStatus;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (order: OrderRow, status: OrderStatus) => Promise<void>;
}) {
  const initialStatus: OrderStatus =
    preset ??
    (ORDER_STATUSES.includes(order?.status as OrderStatus)
      ? (order?.status as OrderStatus)
      : "pending");
  const [status, setStatus] = React.useState<OrderStatus>(initialStatus);
  const [submitting, setSubmitting] = React.useState(false);

  const isDestructive = status === "refunded" || status === "cancelled";
  const orderLabel = order
    ? `#${order.id.slice(0, 8).toUpperCase()}`
    : "";

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!order) return;
    setSubmitting(true);
    try {
      await onSubmit(order, status);
      onOpenChange(false);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Update status</DialogTitle>
          <DialogDescription>
            Change the status of order {orderLabel}.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="o-status">Status</Label>
            <Select
              value={status}
              onValueChange={(v) => setStatus(v as OrderStatus)}
            >
              <SelectTrigger id="o-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ORDER_STATUSES.map((s) => (
                  <SelectItem key={s} value={s} className="capitalize">
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {isDestructive && (
            <p className="text-xs text-destructive">
              This will mark order {orderLabel} as {status}.
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting} aria-busy={submitting}>
              {submitting && <Spinner size="sm" />}
              {submitting ? "Saving…" : "Save status"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
