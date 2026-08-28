import type { Metadata } from "next";
import { db, schema } from "@/lib/db";
import { desc, eq } from "drizzle-orm";
import {
  type OrderRow,
} from "@/components/data-table/columns/orders-columns";
import { resolveAdminOnly } from "@/lib/permissions/page-guards";
import { getCurrentUser } from "@/lib/session";
import { OrdersDataTable } from "@/components/admin/orders-data-table";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Orders",
  description: "Track and manage all customer orders.",
};

export default async function OrdersPage() {
  const actor = await getCurrentUser();
  if (!actor) throw new Error("Unauthenticated");
  const perms = await resolveAdminOnly(actor, "orders");
  const rows = await db
    .select({
      id: schema.orders.id,
      customerName: schema.customers.name,
      productName: schema.products.name,
      quantity: schema.orders.quantity,
      total: schema.orders.total,
      status: schema.orders.status,
      createdAt: schema.orders.createdAt,
    })
    .from(schema.orders)
    .leftJoin(schema.customers, eq(schema.orders.customerId, schema.customers.id))
    .leftJoin(schema.products, eq(schema.orders.productId, schema.products.id))
    .orderBy(desc(schema.orders.createdAt));

  const data: OrderRow[] = rows.map((r) => ({
    id: r.id,
    customerName: r.customerName,
    productName: r.productName,
    quantity: r.quantity,
    total: r.total,
    status: r.status,
    createdAt: r.createdAt,
  }));

  return (
    <div className="enter-up space-y-4">
      <div>
        <h1
          tabIndex={-1}
          className="text-2xl font-semibold tracking-tight focus:outline-none"
        >
          Orders
        </h1>
        <p className="text-sm text-muted-foreground">
          Track and manage all customer orders.
        </p>
      </div>
      <OrdersDataTable
        rows={data}
        canUpdate={perms.canUpdate}
        canDelete={perms.canDelete}
      />
    </div>
  );
}
