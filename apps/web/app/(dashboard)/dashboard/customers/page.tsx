import type { Metadata } from "next";
import { db, schema } from "@/lib/db";
import { desc } from "drizzle-orm";
import {
  type CustomerRow,
} from "@/components/data-table/columns/customers-columns";
import { resolveAdminOnly } from "@/lib/permissions/page-guards";
import { getCurrentUser } from "@/lib/session";
import { CustomersDataTable } from "@/components/admin/customers-data-table";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Customers",
  description: "Manage your customer accounts and view their activity.",
};

export default async function CustomersPage() {
  const actor = await getCurrentUser();
  if (!actor) throw new Error("Unauthenticated");
  const perms = await resolveAdminOnly(actor, "customers");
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
      <CustomersDataTable
        rows={data}
        canUpdate={perms.canUpdate}
        canDelete={perms.canDelete}
      />
    </div>
  );
}
