"use client";

import { DataTable } from "@/components/data-table/data-table";
import {
  benefitEnrollmentColumns,
  type BenefitEnrollmentRow,
} from "@/components/data-table/columns/benefit-enrollments-columns";

export function BenefitEnrollmentsDataTable({
  rows,
}: {
  rows: BenefitEnrollmentRow[];
}) {
  return (
    <DataTable
      columns={benefitEnrollmentColumns}
      data={rows}
      searchKey="employee"
      searchPlaceholder="Search by employee or plan…"
      caption="Benefit enrollments with employee, plan, tier, premium, and status."
      columnLabels={{
        employee: "Employee",
        plan: "Plan",
        premium: "Premium",
        coverage: "Coverage",
        status: "Status",
      }}
      emptyState={{
        title: "No enrollments yet",
        description: "Enroll an employee in a plan to get started.",
      }}
    />
  );
}
