"use client";

import { DataTable } from "@/components/data-table/data-table";
import {
  createRoleColumns,
  type RoleRow,
} from "@/components/data-table/columns/roles-columns";

export function RolesDataTable({
  rows,
  canUpdate,
  canDelete,
}: {
  rows: RoleRow[];
  canUpdate: boolean;
  canDelete: boolean;
}) {
  return (
    <DataTable
      columns={createRoleColumns({ canUpdate, canDelete })}
      data={rows}
      searchKey="name"
      searchPlaceholder="Search roles…"
      caption="Job-level roles with their hierarchy level and usage."
      columnLabels={{
        name: "Role",
        level: "Level",
        isSystem: "Type",
        employeeCount: "Employees",
        actions: "Actions",
      }}
      emptyState={{
        title: "No roles yet",
        description: "Create the first job-level role to start organizing employees.",
      }}
    />
  );
}
