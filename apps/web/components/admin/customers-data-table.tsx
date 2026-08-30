"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { DataTable } from "@/components/data-table/data-table";
import {
  createCustomerColumns,
  type CustomerRow,
} from "@/components/data-table/columns/customers-columns";
import { CustomerForm } from "@/components/admin/customer-form";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

export function CustomersDataTable({
  rows,
  canUpdate,
  canDelete,
}: {
  rows: CustomerRow[];
  canUpdate: boolean;
  canDelete: boolean;
}) {
  const router = useRouter();
  const [editTarget, setEditTarget] = React.useState<CustomerRow | null>(null);

  const handleDelete = React.useCallback(
    async (row: CustomerRow) => {
      if (!window.confirm(`Delete customer "${row.name}" (${row.email})?`)) return;
      try {
        const res = await fetch(`/api/customers/${row.id}`, { method: "DELETE" });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error ?? "Request failed");
        }
        toast.success("Customer deleted", { description: row.email });
        router.refresh();
      } catch (err) {
        toast.error("Delete failed", {
          description: err instanceof Error ? err.message : "Unknown error",
        });
      }
    },
    [router],
  );

  const columns = React.useMemo(
    () =>
      createCustomerColumns(
        { onEdit: setEditTarget, onDelete: handleDelete },
        { canUpdate, canDelete },
      ),
    [canUpdate, canDelete, handleDelete],
  );

  return (
    <>
      <DataTable
        columns={columns}
        data={rows}
        searchKey="name"
        searchPlaceholder="Search customers…"
        caption="Customer accounts with name, email, status, and join date."
        columnLabels={{
          name: "Name",
          email: "Email",
          phone: "Phone",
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
      <Sheet
        open={!!editTarget}
        onOpenChange={(open) => !open && setEditTarget(null)}
      >
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>Edit customer</SheetTitle>
            <SheetDescription>
              Update the customer&rsquo;s details and status.
            </SheetDescription>
          </SheetHeader>
          {editTarget && (
            <div className="mt-4">
              <CustomerForm
                mode="edit"
                initial={{
                  id: editTarget.id,
                  name: editTarget.name,
                  email: editTarget.email,
                  company: editTarget.company,
                  phone: editTarget.phone,
                  status: editTarget.status as "active" | "inactive" | "churned",
                }}
                onDone={() => setEditTarget(null)}
              />
            </div>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
