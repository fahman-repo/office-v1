"use client";

import { DataTable } from "@/components/data-table/data-table";
import {
  createCarpoolColumns,
  type CarpoolRow,
} from "@/components/data-table/columns/carpool-columns";

export function CarpoolDataTable({
  rows,
  canUpdate,
  canDelete,
}: {
  rows: CarpoolRow[];
  canUpdate: boolean;
  canDelete: boolean;
}) {
  return (
    <DataTable
      columns={createCarpoolColumns({ canUpdate, canDelete })}
      data={rows}
      searchKey="pickupLocation"
      searchPlaceholder="Search by pickup, dropoff, or notes…"
      caption="Carpool requests with pickup, mode, status, and dispatch assignment."
      columnLabels={{
        requester: "Requester",
        pickupLocation: "Trip",
        pickupAt: "Pickup",
        mode: "Mode",
        status: "Status",
        assignment: "Assignment",
        actions: "Actions",
      }}
      emptyState={{
        title: "No carpool requests yet",
        description: "File the first request to see it appear here.",
      }}
    />
  );
}
