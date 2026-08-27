import type { Metadata } from "next";
import { db, schema } from "@/lib/db";
import { desc, eq } from "drizzle-orm";
import { DataTable } from "@/components/data-table/data-table";
import {
  orderColumns,
  type OrderRow,
} from "@/components/data-table/columns/orders-columns";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Orders",
  description: "Track and manage all customer orders.",
};

export default async function OrdersPage() {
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
      <DataTable
        columns={orderColumns}
        data={data}
        searchKey="customerName"
        searchPlaceholder="Search by customer…"
        caption="Customer orders with product, quantity, total, and status."
        columnLabels={{
          orderId: "Order",
          customerName: "Customer",
          productName: "Product",
          quantity: "Qty",
          total: "Total",
          status: "Status",
          createdAt: "Date",
          actions: "Actions",
        }}
        emptyState={{
          title: "No orders yet",
          description:
            "When a customer places an order, it will show up here.",
        }}
      />
    </div>
  );
}
