"use client";

import { DataTable } from "@/components/data-table/data-table";
import {
  createLoanColumns,
  type EmployeeLoanRow,
} from "@/components/data-table/columns/loan-columns";

export function LoansDataTable({
  rows,
  canUpdate,
  canDelete,
}: {
  rows: EmployeeLoanRow[];
  canUpdate: boolean;
  canDelete: boolean;
}) {
  return (
    <DataTable
      columns={createLoanColumns({ canUpdate, canDelete })}
      data={rows}
      searchKey="purpose"
      searchPlaceholder="Search by purpose or employee…"
      caption="Employee loans with principal, balance, installment and approval status."
      columnLabels={{
        employee: "Employee",
        purpose: "Purpose",
        principalAmount: "Principal",
        balance: "Balance",
        installmentAmount: "Installment",
        status: "Status",
        managerName: "Manager",
        actions: "Actions",
      }}
      emptyState={{
        title: "No loans yet",
        description: "Create the first employee loan to see it appear here.",
      }}
    />
  );
}
