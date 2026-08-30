import type { Metadata } from "next";
import { db, schema } from "@/lib/db";
import { desc, eq } from "drizzle-orm";
import {
  type OrderRow,
} from "@/components/data-table/columns/orders-columns";
import { resolveAdminOnly } from "@/lib/permissions/page-guards";
import { getCurrentUser } from "@/lib/session";
import { PageHeader } from "@/components/page-header";
import { OrdersDataTable } from "@/components/admin/orders-data-table";
import { NewOrderButton } from "@/components/admin/new-order-button";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Orders",
  description: "Track and manage all customer orders.",
};

export default async function OrdersPage() {
  const actor = await getCurrentUser();
  if (!actor) throw new Error("Unauthenticated");
  const perms = await resolveAdminOnly(actor, "orders");
  const [rows, activeCustomers, activeProducts] = await Promise.all([
    db
      .select({
        id: schema.orders.id,
        customerName: schema.customers.name,
        productName: schema.products.name,
        quantity: schema.orders.quantity,
        unitPrice: schema.orders.unitPrice,
        total: schema.orders.total,
        status: schema.orders.status,
        createdAt: schema.orders.createdAt,
      })
      .from(schema.orders)
      .leftJoin(
        schema.customers,
        eq(schema.orders.customerId, schema.customers.id),
      )
      .leftJoin(schema.products, eq(schema.orders.productId, schema.products.id))
      .orderBy(desc(schema.orders.createdAt)),
    db
      .select({ id: schema.customers.id, name: schema.customers.name })
      .from(schema.customers)
      .where(eq(schema.customers.status, "active"))
      .orderBy(schema.customers.name),
    db
      .select({
        id: schema.products.id,
        name: schema.products.name,
        price: schema.products.price,
      })
      .from(schema.products)
      .where(eq(schema.products.status, "active"))
      .orderBy(schema.products.name),
  ]);

  const data: OrderRow[] = rows.map((r) => ({
    id: r.id,
    customerName: r.customerName,
    productName: r.productName,
    quantity: r.quantity,
    unitPrice: r.unitPrice,
    total: r.total,
    status: r.status,
    createdAt: r.createdAt,
  }));

  return (
    <div className="enter-up space-y-4">
      <PageHeader
        title="Orders"
        description="Track and manage all customer orders."
        action={
          perms.canCreate ? (
            <NewOrderButton customers={activeCustomers} products={activeProducts} />
          ) : null
        }
      />
      <OrdersDataTable
        rows={data}
        canUpdate={perms.canUpdate}
        canDelete={perms.canDelete}
      />
    </div>
  );
}
