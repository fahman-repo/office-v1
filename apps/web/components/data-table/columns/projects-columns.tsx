"use client";

import type { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { MoreHorizontal, ArrowUpRight, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatDate, formatCurrency } from "@/lib/format";
import {
  PROJECT_STATUS_LABEL,
  PROJECT_STATUS_VARIANT,
  PRIORITY_LABEL,
  PRIORITY_VARIANT,
} from "@/lib/work/work-labels";
import type { ProjectRow } from "@/lib/work/work-types";

export type { ProjectRow };

async function deleteProject(id: string, name: string) {
  const ok = window.confirm(
    `Permanently delete the project "${name}"? This also removes all its tasks.`,
  );
  if (!ok) return;
  try {
    const res = await fetch(`/api/projects/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error ?? "Delete failed");
    }
    toast.success("Project deleted", { description: name });
    if (typeof window !== "undefined") window.location.reload();
  } catch (err) {
    toast.error("Could not delete project", {
      description: err instanceof Error ? err.message : "Unknown error",
    });
  }
}

export function createProjectColumns({
  canDelete,
}: {
  canDelete: boolean;
}): ColumnDef<ProjectRow>[] {
  return [
    {
      id: "name",
      accessorKey: "name",
      header: "Project",
      cell: ({ row }) => {
        const p = row.original;
        return (
          <Link
            href={`/dashboard/work/projects/${p.id}`}
            className="group flex flex-col"
          >
            <span className="truncate font-medium group-hover:underline">
              {p.name}
            </span>
            <span className="truncate text-xs text-muted-foreground">
              {p.code}
            </span>
          </Link>
        );
      },
    },
    {
      id: "status",
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => {
        const s = row.original.status;
        return (
          <Badge
            variant={PROJECT_STATUS_VARIANT[s] ?? "secondary"}
            className="capitalize"
          >
            {PROJECT_STATUS_LABEL[s] ?? s}
          </Badge>
        );
      },
    },
    {
      id: "priority",
      accessorKey: "priority",
      header: "Priority",
      cell: ({ row }) => {
        const p = row.original.priority;
        return (
          <Badge
            variant={PRIORITY_VARIANT[p] ?? "secondary"}
            className="capitalize"
          >
            {PRIORITY_LABEL[p] ?? p}
          </Badge>
        );
      },
    },
    {
      id: "department",
      accessorKey: "departmentName",
      header: "Department",
      cell: ({ row }) =>
        row.original.departmentName ? (
          row.original.departmentName
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      id: "manager",
      accessorKey: "managerName",
      header: "Manager",
      cell: ({ row }) =>
        row.original.managerName ? (
          row.original.managerName
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      id: "targetEndDate",
      accessorKey: "targetEndDate",
      header: "Target end",
      cell: ({ row }) =>
        row.original.targetEndDate ? (
          formatDate(row.original.targetEndDate)
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      id: "budget",
      accessorKey: "budget",
      header: "Budget",
      cell: ({ row }) => (
        <span className="font-medium">
          {formatCurrency(row.original.budget, row.original.currency)}
        </span>
      ),
    },
    {
      id: "progress",
      accessorKey: "progressPct",
      header: "Progress",
      cell: ({ row }) => {
        const pct = row.original.progressPct;
        const done = row.original.doneTasks;
        const total = row.original.totalTasks;
        return (
          <div className="flex w-44 flex-col gap-1">
            <Progress value={pct} aria-label={`Progress ${pct}%`} />
            <span className="text-xs text-muted-foreground">
              {done} / {total} tasks · {pct}%
            </span>
          </div>
        );
      },
    },
    {
      id: "actions",
      cell: ({ row }) => {
        const p = row.original;
        if (!canDelete) return null;
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="relative size-8 after:absolute after:-inset-2 after:content-['']"
                aria-label={`Open menu for project ${p.name}`}
              >
                <MoreHorizontal aria-hidden="true" className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem asChild>
                <Link href={`/dashboard/work/projects/${p.id}`}>
                  <ArrowUpRight aria-hidden="true" className="size-3.5" />
                  Open project
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onClick={() => deleteProject(p.id, p.name)}
              >
                <Trash2 aria-hidden="true" className="size-3.5" />
                Delete project
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];
}

export const projectColumns: ColumnDef<ProjectRow>[] = createProjectColumns({
  canDelete: true,
});
