"use client";

import { DataTable } from "@/components/data-table/data-table";
import {
  createCustomerColumns,
  type CustomerRow,
} from "@/components/data-table/columns/customers-columns";

export function CustomersDataTable({
  rows,
  canUpdate,
  canDelete,
}: {
  rows: CustomerRow[];
  canUpdate: boolean;
  canDelete: boolean;
}) {
  return (
    <DataTable
      columns={createCustomerColumns({ canUpdate, canDelete })}
      data={rows}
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
  );
}
