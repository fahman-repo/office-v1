"use client";

import { DataTable } from "@/components/data-table/data-table";
import type { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/format";

type Row = {
  id: string;
  name: string;
  description: string | null;
  departmentId: string | null;
  departmentName: string | null;
  estimatedDays: number | null;
  createdAt: Date;
  taskCount: number;
  planCount: number;
};

function buildColumns(): ColumnDef<Row>[] {
  return [
    {
      accessorKey: "name",
      header: "Name",
      cell: ({ row }) => (
        <Link
          href={`/dashboard/onboarding/templates/${row.original.id}`}
          className="font-medium hover:underline"
        >
          {row.original.name}
        </Link>
      ),
    },
    {
      accessorKey: "departmentName",
      header: "Department",
      cell: ({ row }) => row.original.departmentName ?? "Any",
    },
    {
      accessorKey: "taskCount",
      header: "Tasks",
      cell: ({ row }) => (
        <span className="tabular-nums">{row.original.taskCount}</span>
      ),
    },
    {
      accessorKey: "planCount",
      header: "Times used",
      cell: ({ row }) => (
        <span className="tabular-nums">{row.original.planCount}</span>
      ),
    },
    {
      accessorKey: "estimatedDays",
      header: "ETA",
      cell: ({ row }) =>
        row.original.estimatedDays != null ? (
          <Badge variant="secondary">{row.original.estimatedDays} days</Badge>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      accessorKey: "createdAt",
      header: "Created",
      cell: ({ row }) => formatDate(row.original.createdAt),
    },
  ];
}

export function OnboardingTemplatesDataTable({ rows }: { rows: Row[] }) {
  return (
    <DataTable
      columns={buildColumns()}
      data={rows}
      searchKey="name"
      searchPlaceholder="Search templates…"
      caption="Reusable onboarding templates."
      columnLabels={{
        name: "Name",
        departmentName: "Department",
        taskCount: "Tasks",
        planCount: "Times used",
        estimatedDays: "ETA",
        createdAt: "Created",
      }}
      emptyState={{
        title: "No templates yet",
        description: "Create your first template to standardize onboarding.",
      }}
    />
  );
}
