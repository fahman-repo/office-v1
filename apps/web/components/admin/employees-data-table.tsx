"use client";

import { DataTable } from "@/components/data-table/data-table";
import {
  createEmployeeColumns,
  type EmployeeRow,
} from "@/components/data-table/columns/employees-columns";

export function EmployeesDataTable({
  rows,
  canUpdate,
  canDelete,
}: {
  rows: EmployeeRow[];
  canUpdate: boolean;
  canDelete: boolean;
}) {
  return (
    <DataTable
      columns={createEmployeeColumns({ canUpdate, canDelete })}
      data={rows}
      searchKey="firstName"
      searchPlaceholder="Search by name, email, or title…"
      caption="Employees with role, department, status, hire date, and manager."
      columnLabels={{
        firstName: "Employee",
        title: "Title",
        departmentName: "Department",
        roleName: "Role",
        status: "Status",
        hireDate: "Hired",
        managerName: "Manager",
        actions: "Actions",
      }}
      emptyState={{
        title: "No employees yet",
        description: "Add your first hire to get the directory started.",
      }}
    />
  );
}
