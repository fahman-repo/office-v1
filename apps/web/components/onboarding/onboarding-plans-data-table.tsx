"use client";

import { DataTable } from "@/components/data-table/data-table";
import type { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { PlanStatusBadge } from "@/components/onboarding/plan-status-badge";
import { Progress } from "@/components/ui/progress";
import { formatDate } from "@/lib/format";

type Row = {
  id: string;
  status: string;
  startDate: Date;
  completedAt: Date | null;
  targetCompletionDate: Date | null;
  employeeId: string;
  employeeFirstName: string | null;
  employeeLastName: string | null;
  employeeNumber: string | null;
  templateId: string | null;
  templateName: string | null;
  totalTasks: number;
  completedTasks: number;
  skippedTasks: number;
};

function buildColumns(): ColumnDef<Row>[] {
  return [
    {
      id: "employee",
      header: "Employee",
      cell: ({ row }) => {
        const r = row.original;
        return (
          <Link
            href={`/dashboard/onboarding/plans/${r.id}`}
            className="font-medium hover:underline"
          >
            {r.employeeFirstName} {r.employeeLastName}
          </Link>
        );
      },
    },
    {
      accessorKey: "templateName",
      header: "Template",
      cell: ({ row }) => row.original.templateName ?? "Default tasks",
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => <PlanStatusBadge status={row.original.status} />,
    },
    {
      id: "progress",
      header: "Progress",
      cell: ({ row }) => {
        const r = row.original;
        const denom = Math.max(1, r.totalTasks - r.skippedTasks);
        const pct = Math.round((r.completedTasks / denom) * 100);
        return (
          <div className="flex items-center gap-2">
            <Progress
              className="w-32"
              value={pct}
              label={`${r.employeeFirstName ?? ""} plan progress`}
            />
            <span className="tabular-nums text-xs text-muted-foreground">
              {r.completedTasks}/{r.totalTasks}
            </span>
          </div>
        );
      },
    },
    {
      accessorKey: "startDate",
      header: "Started",
      cell: ({ row }) => formatDate(row.original.startDate),
    },
    {
      accessorKey: "completedAt",
      header: "Completed",
      cell: ({ row }) =>
        row.original.completedAt ? formatDate(row.original.completedAt) : "—",
    },
  ];
}

export function OnboardingPlansDataTable({ rows }: { rows: Row[] }) {
  return (
    <DataTable
      columns={buildColumns()}
      data={rows}
      searchKey="employeeFirstName"
      searchPlaceholder="Search by employee…"
      caption="Onboarding plans with status and progress."
      columnLabels={{
        employee: "Employee",
        templateName: "Template",
        status: "Status",
        progress: "Progress",
        startDate: "Started",
        completedAt: "Completed",
      }}
      emptyState={{
        title: "No plans yet",
        description: "Start one from the active hires page.",
      }}
    />
  );
}
