import type { Metadata } from "next";
import { db, schema } from "@/lib/db";
import { desc, eq } from "drizzle-orm";
import { resolveAdminOnly } from "@/lib/permissions/page-guards";
import { getCurrentUser } from "@/lib/session";
import { PageHeader } from "@/components/page-header";
import { InventoryDataTable, NewAdjustStockButton } from "@/components/inventory/inventory-data-table";
import {
  StockMovementsTable,
  type StockMovementRow,
} from "@/components/inventory/stock-movements-table";
import type { InventoryRow } from "@/components/inventory/inventory-columns";
import type { InventoryProduct } from "@/components/inventory/adjust-stock-dialog";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Inventory",
  description: "Track and adjust product stock levels.",
};

export default async function InventoryPage() {
  const actor = await getCurrentUser();
  if (!actor) throw new Error("Unauthenticated");
  const perms = await resolveAdminOnly(actor, "products");

  const products = await db
    .select()
    .from(schema.products)
    .orderBy(schema.products.name);

  const movements = await db
    .select({
      id: schema.productStockMovements.id,
      productName: schema.products.name,
      productSku: schema.products.sku,
      delta: schema.productStockMovements.delta,
      type: schema.productStockMovements.type,
      referenceType: schema.productStockMovements.referenceType,
      referenceId: schema.productStockMovements.referenceId,
      notes: schema.productStockMovements.notes,
      actorName: schema.productStockMovements.actorName,
      createdAt: schema.productStockMovements.createdAt,
    })
    .from(schema.productStockMovements)
    .innerJoin(
      schema.products,
      eq(schema.productStockMovements.productId, schema.products.id),
    )
    .orderBy(desc(schema.productStockMovements.createdAt))
    .limit(50);

  const rows: InventoryRow[] = products.map((p) => ({
    id: p.id,
    name: p.name,
    sku: p.sku,
    category: p.category,
    price: p.price,
    stock: p.stock,
    minStock: p.minStock,
    isLowStock: p.stock <= p.minStock,
    status: p.status,
  }));

  const movementRows: StockMovementRow[] = movements.map((m) => ({
    ...m,
  }));

  const adjustProducts: InventoryProduct[] = products.map((p) => ({
    id: p.id,
    name: p.name,
    sku: p.sku,
    stock: p.stock,
  }));

  return (
    <div className="enter-up space-y-6">
      <PageHeader
        title="Inventory"
        description="Track and adjust product stock levels."
        action={
          perms.canUpdate ? <NewAdjustStockButton products={adjustProducts} /> : null
        }
      />
      <InventoryDataTable rows={rows} canUpdate={perms.canUpdate} />
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Recent stock movements</h2>
        <StockMovementsTable rows={movementRows} />
      </section>
    </div>
  );
}
