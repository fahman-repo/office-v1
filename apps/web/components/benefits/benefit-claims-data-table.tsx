"use client";

import { DataTable } from "@/components/data-table/data-table";
import {
  createBenefitClaimColumns,
  type BenefitClaimRow,
} from "@/components/data-table/columns/benefit-claims-columns";

export function BenefitClaimsDataTable({
  rows,
  canUpdate,
  canDelete,
}: {
  rows: BenefitClaimRow[];
  canUpdate: boolean;
  canDelete: boolean;
}) {
  return (
    <DataTable
      columns={createBenefitClaimColumns({ canUpdate, canDelete })}
      data={rows}
      searchKey="service"
      searchPlaceholder="Search by provider, employee, or description…"
      caption="All benefit claims with their matrix-approval status."
      columnLabels={{
        requester: "Employee",
        service: "Service",
        amount: "Amount",
        plan: "Plan",
        status: "Status",
        submitted: "Submitted",
        actions: "",
      }}
      emptyState={{
        title: "No claims yet",
        description: "File the first claim to see it appear here.",
      }}
    />
  );
}
