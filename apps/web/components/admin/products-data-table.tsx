"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { DataTable } from "@/components/data-table/data-table";
import {
  createProductColumns,
  type ProductRow,
} from "@/components/data-table/columns/products-columns";
import { ProductForm } from "@/components/admin/product-form";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

type ProductStatus = "active" | "draft" | "archived";

export function ProductsDataTable({
  rows,
  canUpdate,
  canDelete,
}: {
  rows: ProductRow[];
  canUpdate: boolean;
  canDelete: boolean;
}) {
  const router = useRouter();
  const [editTarget, setEditTarget] = React.useState<ProductRow | null>(null);
  const [duplicateTarget, setDuplicateTarget] =
    React.useState<ProductRow | null>(null);

  const handleDelete = React.useCallback(
    async (row: ProductRow) => {
      if (!window.confirm(`Delete product "${row.name}" (${row.sku})?`)) return;
      try {
        const res = await fetch(`/api/products/${row.id}`, { method: "DELETE" });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error ?? "Request failed");
        }
        toast.success("Product deleted", { description: row.sku });
        router.refresh();
      } catch (err) {
        toast.error("Delete failed", {
          description: err instanceof Error ? err.message : "Unknown error",
        });
      }
    },
    [router],
  );

  const handleArchive = React.useCallback(
    async (row: ProductRow) => {
      const nextStatus: ProductStatus =
        row.status === "archived" ? "active" : "archived";
      try {
        const res = await fetch(`/api/products/${row.id}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ status: nextStatus }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(
            data?.error?.formErrors?.[0] ?? data.error ?? "Request failed",
          );
        }
        toast.success(
          nextStatus === "archived" ? "Product archived" : "Product set active",
          { description: row.sku },
        );
        router.refresh();
      } catch (err) {
        toast.error("Update failed", {
          description: err instanceof Error ? err.message : "Unknown error",
        });
      }
    },
    [router],
  );

  const columns = React.useMemo(
    () =>
      createProductColumns(
        {
          onEdit: setEditTarget,
          onDuplicate: setDuplicateTarget,
          onArchive: handleArchive,
          onDelete: handleDelete,
        },
        { canUpdate, canDelete },
      ),
    [canUpdate, canDelete, handleArchive, handleDelete],
  );

  return (
    <>
      <DataTable
        columns={columns}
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
      <Sheet
        open={!!editTarget}
        onOpenChange={(open) => !open && setEditTarget(null)}
      >
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>Edit product</SheetTitle>
            <SheetDescription>
              Update the product&rsquo;s details and status.
            </SheetDescription>
          </SheetHeader>
          {editTarget && (
            <div className="mt-4">
              <ProductForm
                mode="edit"
                initial={{
                  id: editTarget.id,
                  name: editTarget.name,
                  sku: editTarget.sku,
                  description: editTarget.description,
                  category: editTarget.category,
                  price: editTarget.price,
                  stock: editTarget.stock,
                  minStock: editTarget.minStock,
                  status: editTarget.status as ProductStatus,
                }}
                onDone={() => setEditTarget(null)}
              />
            </div>
          )}
        </SheetContent>
      </Sheet>
      <Sheet
        open={!!duplicateTarget}
        onOpenChange={(open) => !open && setDuplicateTarget(null)}
      >
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>Duplicate product</SheetTitle>
            <SheetDescription>
              Creates a copy of {duplicateTarget?.name}. SKU must be unique.
            </SheetDescription>
          </SheetHeader>
          {duplicateTarget && (
            <div className="mt-4">
              <ProductForm
                mode="create"
                initial={{
                  id: duplicateTarget.id,
                  name: `${duplicateTarget.name} (Copy)`,
                  sku: `${duplicateTarget.sku}-copy`,
                  description: duplicateTarget.description,
                  category: duplicateTarget.category,
                  price: duplicateTarget.price,
                  stock: duplicateTarget.stock,
                  minStock: duplicateTarget.minStock,
                  status: duplicateTarget.status as ProductStatus,
                }}
                onDone={() => setDuplicateTarget(null)}
              />
            </div>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
