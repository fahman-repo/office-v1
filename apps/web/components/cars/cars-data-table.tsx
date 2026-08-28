"use client";

import { DataTable } from "@/components/data-table/data-table";
import {
  createCarsColumns,
  type CarRow,
} from "@/components/data-table/columns/cars-columns";

export function CarsDataTable({
  rows,
  canUpdate,
  canDelete,
}: {
  rows: CarRow[];
  canUpdate: boolean;
  canDelete: boolean;
}) {
  return (
    <DataTable
      columns={createCarsColumns({ canUpdate, canDelete })}
      data={rows}
      searchKey="plateNumber"
      searchPlaceholder="Search by plate, name, or model…"
      caption="Office car registry with plate, capacity, fuel, and current status."
      columnLabels={{
        plateNumber: "Plate",
        name: "Name",
        capacity: "Capacity",
        fuelType: "Fuel",
        status: "Status",
        actions: "Actions",
      }}
      emptyState={{
        title: "No cars registered yet",
        description: "Add your first office car to start dispatching.",
      }}
    />
  );
}
