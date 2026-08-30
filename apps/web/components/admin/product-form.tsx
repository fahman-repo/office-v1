"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type ProductStatus = "active" | "draft" | "archived";

export function ProductForm({
  initial,
  mode = "create",
  onDone,
}: {
  initial?: {
    id: string;
    name: string;
    sku: string;
    description: string | null;
    category: string | null;
    price: number;
    stock: number;
    minStock: number;
    status: ProductStatus;
  };
  mode?: "create" | "edit";
  onDone?: () => void;
}) {
  const router = useRouter();
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [status, setStatus] = React.useState<ProductStatus>(
    initial?.status ?? "active",
  );

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);

    setError(null);
    setSubmitting(true);

    const name = String(data.get("name") ?? "").trim();
    const sku = String(data.get("sku") ?? "").trim();
    const category = String(data.get("category") ?? "").trim();
    const description = String(data.get("description") ?? "").trim();
    const price = Number(data.get("price"));
    const stock = Number(String(data.get("stock") ?? "").trim() || 0);
    const minStock = Number(String(data.get("minStock") ?? "").trim() || 0);

    const payload =
      mode === "create"
        ? {
            name,
            sku,
            description: description || null,
            category: category || null,
            price,
            stock,
            minStock,
            status,
          }
        : {
            name,
            description: description || null,
            category: category || null,
            price,
            stock,
            minStock,
            status,
          };

    try {
      const url =
        mode === "create" ? "/api/products" : `/api/products/${initial!.id}`;
      const method = mode === "create" ? "POST" : "PATCH";
      const res = await fetch(url, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(
          err?.error?.formErrors?.[0] ?? err.error ?? "Save failed",
        );
      }
      toast.success(mode === "create" ? "Product created" : "Product updated", {
        description: name,
      });
      router.refresh();
      if (onDone) onDone();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      setError(msg);
      toast.error("Could not save product", { description: msg });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="p-name">Name</Label>
        <Input
          id="p-name"
          name="name"
          defaultValue={initial?.name}
          required
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="p-sku">SKU</Label>
        <Input
          id="p-sku"
          name="sku"
          defaultValue={initial?.sku}
          disabled={mode === "edit"}
          required
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="p-price">Price</Label>
          <Input
            id="p-price"
            name="price"
            type="number"
            step="0.01"
            min="0"
            defaultValue={initial?.price}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="p-stock">Stock</Label>
          <Input
            id="p-stock"
            name="stock"
            type="number"
            step="1"
            min="0"
            defaultValue={initial?.stock ?? 0}
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="p-min-stock">Minimum stock</Label>
        <Input
          id="p-min-stock"
          name="minStock"
          type="number"
          step="1"
          min="0"
          defaultValue={initial?.minStock ?? 0}
        />
        <p className="text-xs text-muted-foreground">
          Warning is shown when stock falls to or below this level.
        </p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="p-category">Category</Label>
        <Input
          id="p-category"
          name="category"
          defaultValue={initial?.category ?? ""}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="p-description">Description</Label>
        <Textarea
          id="p-description"
          name="description"
          rows={3}
          defaultValue={initial?.description ?? ""}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="p-status">Status</Label>
        <Select
          value={status}
          onValueChange={(v) => setStatus(v as ProductStatus)}
        >
          <SelectTrigger id="p-status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="archived">Archived</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
      <div className="flex items-center justify-end gap-3 pt-2">
        <Button type="submit" disabled={submitting} aria-busy={submitting}>
          {submitting && <Spinner size="sm" />}
          {submitting
            ? "Saving…"
            : mode === "create"
              ? "Create product"
              : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
