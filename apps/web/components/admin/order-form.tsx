"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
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
import { formatCurrency } from "@/lib/format";

export function OrderForm({
  customers,
  products,
  onDone,
}: {
  customers: { id: string; name: string }[];
  products: { id: string; name: string; price: number }[];
  onDone?: () => void;
}) {
  const router = useRouter();
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [customerId, setCustomerId] = React.useState<string>("");
  const [productId, setProductId] = React.useState<string>("");
  const [quantity, setQuantity] = React.useState(1);

  const selectedProduct = products.find((p) => p.id === productId);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!customerId) {
      setError("Select a customer.");
      return;
    }
    if (!productId) {
      setError("Select a product.");
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          customerId,
          productId,
          quantity,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(
          err?.error?.formErrors?.[0] ?? err.error ?? "Save failed",
        );
      }
      toast.success("Order created", {
        description: selectedProduct
          ? `${selectedProduct.name} × ${quantity}`
          : undefined,
      });
      router.refresh();
      if (onDone) onDone();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      setError(msg);
      toast.error("Could not create order", { description: msg });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="o-customer">Customer</Label>
        {customers.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No active customers. Add a customer first.
          </p>
        ) : (
          <Select value={customerId} onValueChange={setCustomerId}>
            <SelectTrigger id="o-customer">
              <SelectValue placeholder="Select a customer" />
            </SelectTrigger>
            <SelectContent>
              {customers.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="o-product">Product</Label>
        {products.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No active products. Add a product first.
          </p>
        ) : (
          <Select value={productId} onValueChange={setProductId}>
            <SelectTrigger id="o-product">
              <SelectValue placeholder="Select a product" />
            </SelectTrigger>
            <SelectContent>
              {products.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="o-quantity">Quantity</Label>
        <Input
          id="o-quantity"
          name="quantity"
          type="number"
          min={1}
          step={1}
          value={quantity}
          onChange={(e) => {
            const parsed = Number.parseInt(e.target.value, 10);
            setQuantity(Number.isNaN(parsed) ? 0 : parsed);
          }}
          required
        />
      </div>
      {selectedProduct && (
        <div className="flex items-center justify-between rounded-md border bg-muted/40 px-3 py-2 text-sm">
          <span className="text-muted-foreground">Order total</span>
          <span className="font-medium tabular-nums">
            {formatCurrency(selectedProduct.price * Math.max(quantity, 0))}
          </span>
        </div>
      )}
      {error && <p className="text-xs text-destructive">{error}</p>}
      <div className="flex items-center justify-end gap-3 pt-2">
        <Button
          type="submit"
          disabled={
            submitting || customers.length === 0 || products.length === 0
          }
          aria-busy={submitting}
        >
          {submitting && <Spinner size="sm" />}
          {submitting ? "Creating…" : "Create order"}
        </Button>
      </div>
    </form>
  );
}
