"use client";

import { DataTable } from "@/components/data-table/data-table";
import {
  createProjectColumns,
  type ProjectRow,
} from "@/components/data-table/columns/projects-columns";

type ProjectsDataTableProps = {
  rows: ProjectRow[];
  canDelete: boolean;
};

export function ProjectsDataTable({ rows, canDelete }: ProjectsDataTableProps) {
  return (
    <DataTable
      columns={createProjectColumns({ canDelete })}
      data={rows}
      searchKey="name"
      searchPlaceholder="Search projects…"
      emptyState={{
        title: "No projects yet",
        description: "Create your first project to start tracking tasks and capacity.",
      }}
    />
  );
}
