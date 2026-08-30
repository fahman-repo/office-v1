import type { Metadata } from "next";
import { db, schema } from "@/lib/db";
import { desc } from "drizzle-orm";
import { type ProductRow } from "@/components/data-table/columns/products-columns";
import { resolveCrudPermissions } from "@/lib/permissions/page-guards";
import { getCurrentUser } from "@/lib/session";
import { PageHeader } from "@/components/page-header";
import { NewProductButton } from "@/components/admin/new-product-button";
import { ProductsDataTable } from "@/components/admin/products-data-table";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Products",
  description: "Manage your product catalog, pricing, and inventory.",
};

export default async function ProductsPage() {
  const actor = await getCurrentUser();
  if (!actor) throw new Error("Unauthenticated");
  const perms = await resolveCrudPermissions(actor, "products");
  const rows = await db
    .select()
    .from(schema.products)
    .orderBy(desc(schema.products.createdAt));

  const data: ProductRow[] = rows.map((r) => ({
    id: r.id,
    name: r.name,
    sku: r.sku,
    description: r.description,
    category: r.category,
    price: r.price,
    stock: r.stock,
    minStock: r.minStock,
    status: r.status,
    createdAt: r.createdAt,
  }));

  return (
    <div className="enter-up space-y-4">
      <PageHeader
        title="Products"
        description="Manage your product catalog, pricing, and inventory."
        action={perms.canCreate ? <NewProductButton /> : null}
      />
      <ProductsDataTable
        rows={data}
        canUpdate={perms.canUpdate}
        canDelete={perms.canDelete}
      />
    </div>
  );
}
