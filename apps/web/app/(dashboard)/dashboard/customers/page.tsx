import type { Metadata } from "next";
import { db, schema } from "@/lib/db";
import { desc } from "drizzle-orm";
import { DataTable } from "@/components/data-table/data-table";
import {
  customerColumns,
  type CustomerRow,
} from "@/components/data-table/columns/customers-columns";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Customers",
  description: "Manage your customer accounts and view their activity.",
};

export default async function CustomersPage() {
  const rows = await db
    .select()
    .from(schema.customers)
    .orderBy(desc(schema.customers.createdAt));

  const data: CustomerRow[] = rows.map((r) => ({
    id: r.id,
    name: r.name,
    email: r.email,
    company: r.company,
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
          Customers
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage your customer accounts and view their activity.
        </p>
      </div>
      <DataTable
        columns={customerColumns}
        data={data}
        searchKey="name"
        searchPlaceholder="Search customers…"
        caption="Customer accounts with name, email, status, and join date."
        columnLabels={{
          name: "Name",
          email: "Email",
          status: "Status",
          createdAt: "Joined",
          actions: "Actions",
        }}
        emptyState={{
          title: "No customers yet",
          description:
            "When a customer signs up or is added, they will show up here.",
        }}
      />
    </div>
  );
}
