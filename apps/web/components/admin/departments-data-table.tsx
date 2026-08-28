"use client";

import { DataTable } from "@/components/data-table/data-table";
import {
  createDepartmentColumns,
  type DepartmentRow,
} from "@/components/data-table/columns/departments-columns";

export function DepartmentsDataTable({
  rows,
  canUpdate,
  canDelete,
}: {
  rows: DepartmentRow[];
  canUpdate: boolean;
  canDelete: boolean;
}) {
  return (
    <DataTable
      columns={createDepartmentColumns({ canUpdate, canDelete })}
      data={rows}
      searchKey="name"
      searchPlaceholder="Search departments…"
      caption="Departments with parent, head, and headcount."
      columnLabels={{
        name: "Department",
        parentName: "Parent",
        headName: "Head",
        employeeCount: "Headcount",
        actions: "Actions",
      }}
      emptyState={{
        title: "No departments yet",
        description: "Create your first department to start grouping employees.",
      }}
    />
  );
}
