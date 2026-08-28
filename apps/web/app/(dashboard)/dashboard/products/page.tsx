import type { Metadata } from "next";
import { db, schema } from "@/lib/db";
import { desc } from "drizzle-orm";
import {
  type ProductRow,
} from "@/components/data-table/columns/products-columns";
import { resolveAdminOnly } from "@/lib/permissions/page-guards";
import { getCurrentUser } from "@/lib/session";
import { ProductsDataTable } from "@/components/admin/products-data-table";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Products",
  description: "Manage your product catalog, pricing, and inventory.",
};

export default async function ProductsPage() {
  const actor = await getCurrentUser();
  if (!actor) throw new Error("Unauthenticated");
  const perms = await resolveAdminOnly(actor, "products");
  const rows = await db
    .select()
    .from(schema.products)
    .orderBy(desc(schema.products.createdAt));

  const data: ProductRow[] = rows.map((r) => ({
    id: r.id,
    name: r.name,
    sku: r.sku,
    category: r.category,
    price: r.price,
    stock: r.stock,
    status: r.status,
  }));

  return (
    <div className="enter-up space-y-4">
      <div>
        <h1
          tabIndex={-1}
          className="text-2xl font-semibold tracking-tight focus:outline-none"
        >
          Products
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage your product catalog, pricing, and inventory.
        </p>
      </div>
      <ProductsDataTable
        rows={data}
        canUpdate={perms.canUpdate}
        canDelete={perms.canDelete}
      />
    </div>
  );
}
