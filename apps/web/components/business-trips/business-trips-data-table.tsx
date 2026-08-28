"use client";

import { DataTable } from "@/components/data-table/data-table";
import {
  createBusinessTripColumns,
  type BusinessTripRow,
} from "@/components/data-table/columns/business-trips-columns";

export function BusinessTripsDataTable({
  rows,
  canUpdate,
  canDelete,
}: {
  rows: BusinessTripRow[];
  canUpdate: boolean;
  canDelete: boolean;
}) {
  return (
    <DataTable
      columns={createBusinessTripColumns({ canUpdate, canDelete })}
      data={rows}
      searchKey="destination"
      searchPlaceholder="Search by destination or purpose…"
      caption="Business trip requests with destination, dates, budget, and approval status."
      columnLabels={{
        requester: "Requester",
        destination: "Destination",
        dates: "Dates",
        estimatedBudget: "Budget",
        status: "Status",
        managerName: "Manager",
        hrName: "HR",
        actions: "Actions",
      }}
      emptyState={{
        title: "No business trips yet",
        description: "File the first request to see it appear here.",
      }}
    />
  );
}
