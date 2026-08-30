"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

export type InventoryProduct = {
  id: string;
  name: string;
  sku: string;
  stock: number;
};

const MOVEMENT_TYPES = [
  { value: "purchase", label: "Purchase (stock in)" },
  { value: "adjustment", label: "Adjustment" },
  { value: "return", label: "Return (stock in)" },
] as const;

export function AdjustStockDialog({
  products,
  initialProductId,
  trigger,
  open: openProp,
  onOpenChange: onOpenChangeProp,
}: {
  products: InventoryProduct[];
  initialProductId?: string;
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const router = useRouter();
  const [internalOpen, setInternalOpen] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [productId, setProductId] = React.useState(initialProductId ?? "");
  const [direction, setDirection] = React.useState<"in" | "out">("in");
  const [type, setType] = React.useState<string>("purchase");

  const isControlled = openProp !== undefined;
  const open = isControlled ? openProp : internalOpen;

  // Keep the selected product in sync with the row the user clicked.
  // When the parent flips `open` to true externally, Radix doesn't fire
  // `onOpenChange`, so we mirror `initialProductId` into `productId` ourselves.
  React.useEffect(() => {
    if (open && initialProductId && initialProductId !== productId) {
      setProductId(initialProductId);
    }
  }, [open, initialProductId, productId]);

  function handleOpenChange(next: boolean) {
    if (!isControlled) setInternalOpen(next);
    onOpenChangeProp?.(next);
    if (next && initialProductId) setProductId(initialProductId);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setError(null);

    const qty = Number(String(data.get("quantity") ?? "").trim());
    if (!productId) {
      setError("Please select a product.");
      return;
    }
    if (!Number.isInteger(qty) || qty <= 0) {
      setError("Quantity must be a positive whole number.");
      return;
    }

    const delta = direction === "in" ? qty : -qty;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/products/${productId}/adjust-stock`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          delta,
          type,
          notes: String(data.get("notes") ?? "").trim() || null,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error?.formErrors?.[0] ?? err.error ?? "Adjustment failed");
      }
      toast.success("Stock adjusted", {
        description: `${delta > 0 ? "+" : ""}${delta} applied`,
      });
      router.refresh();
      handleOpenChange(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      setError(msg);
      toast.error("Could not adjust stock", { description: msg });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Adjust stock</DialogTitle>
          <DialogDescription>
            Record a stock movement. Stock out is rejected if it would make
            stock negative.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="adj-product">Product</Label>
            <Select value={productId} onValueChange={setProductId}>
              <SelectTrigger id="adj-product">
                <SelectValue placeholder="Select a product" />
              </SelectTrigger>
              <SelectContent>
                {products.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name} ({p.sku}) — {p.stock} in stock
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="adj-direction">Direction</Label>
              <Select
                value={direction}
                onValueChange={(v) => setDirection(v as "in" | "out")}
              >
                <SelectTrigger id="adj-direction">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="in">Stock in (+)</SelectItem>
                  <SelectItem value="out">Stock out (−)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="adj-quantity">Quantity</Label>
              <Input
                id="adj-quantity"
                name="quantity"
                type="number"
                step="1"
                min="1"
                required
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="adj-type">Type</Label>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger id="adj-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MOVEMENT_TYPES.map((t) => (
                  <SelectItem key={t.value} value={t.value}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="adj-notes">Notes</Label>
            <Textarea
              id="adj-notes"
              name="notes"
              rows={2}
              placeholder="Optional reason for this adjustment"
            />
          </div>
          {error && <p className="text-xs text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={submitting} aria-busy={submitting}>
              {submitting && <Spinner size="sm" />}
              {submitting ? "Applying…" : "Apply adjustment"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
