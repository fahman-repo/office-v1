"use client";

import { DataTable } from "@/components/data-table/data-table";
import {
  createBenefitPlanColumns,
  type BenefitPlanRow,
} from "@/components/data-table/columns/benefit-plans-columns";

export function BenefitPlansDataTable({
  rows,
  canUpdate,
  canDelete,
}: {
  rows: BenefitPlanRow[];
  canUpdate: boolean;
  canDelete: boolean;
}) {
  return (
    <DataTable
      columns={createBenefitPlanColumns({ canUpdate, canDelete })}
      data={rows}
      searchKey="name"
      searchPlaceholder="Search by name, code, or provider…"
      caption="Benefit plan catalog with provider, status, and adoption."
      columnLabels={{
        name: "Plan",
        category: "Category",
        provider: "Provider",
        tiers: "Tiers",
        enrollments: "Enrollments",
        status: "Status",
        actions: "",
      }}
      emptyState={{
        title: "No plans yet",
        description: "Create your first benefit plan to get started.",
      }}
    />
  );
}
