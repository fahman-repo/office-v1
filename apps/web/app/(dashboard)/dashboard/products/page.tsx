import type { Metadata } from "next";
import { db, schema } from "@/lib/db";
import { desc } from "drizzle-orm";
import { DataTable } from "@/components/data-table/data-table";
import {
  productColumns,
  type ProductRow,
} from "@/components/data-table/columns/products-columns";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Products",
  description: "Manage your product catalog, pricing, and inventory.",
};

export default async function ProductsPage() {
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
      <DataTable
        columns={productColumns}
        data={data}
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
    </div>
  );
}
