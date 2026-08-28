"use client";

import type { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { Clock, MoreHorizontal, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatDate } from "@/lib/format";
import {
  TASK_STATUS_LABEL,
  TASK_STATUS_VARIANT,
  PRIORITY_LABEL,
  PRIORITY_VARIANT,
} from "@/lib/work/work-labels";
import type { TaskRow } from "@/lib/work/work-types";

export type { TaskRow };

async function updateStatus(id: string, status: string, title: string) {
  try {
    const res = await fetch(`/api/tasks/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error ?? "Update failed");
    }
    toast.success("Status updated", { description: title });
    if (typeof window !== "undefined") window.location.reload();
  } catch (err) {
    toast.error("Could not update task", {
      description: err instanceof Error ? err.message : "Unknown error",
    });
  }
}

async function deleteTask(id: string, title: string) {
  const ok = window.confirm(`Permanently delete the task "${title}"?`);
  if (!ok) return;
  try {
    const res = await fetch(`/api/tasks/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error ?? "Delete failed");
    }
    toast.success("Task deleted", { description: title });
    if (typeof window !== "undefined") window.location.reload();
  } catch (err) {
    toast.error("Could not delete task", {
      description: err instanceof Error ? err.message : "Unknown error",
    });
  }
}

export function createTaskColumns({
  canUpdate,
  canDelete,
  onLogTime,
}: {
  canUpdate: boolean;
  canDelete: boolean;
  onLogTime?: (task: TaskRow) => void;
}): ColumnDef<TaskRow>[] {
  return [
    {
      id: "title",
      accessorKey: "title",
      header: "Task",
      cell: ({ row }) => {
        const t = row.original;
        return (
          <Link
            href={`/dashboard/work/projects/${t.projectId}`}
            className="group flex flex-col"
          >
            <span className="truncate font-medium group-hover:underline">
              {t.title}
            </span>
            <span className="truncate text-xs text-muted-foreground">
              {t.taskNumber} · {t.projectName}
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
            variant={TASK_STATUS_VARIANT[s] ?? "secondary"}
            className="capitalize"
          >
            {TASK_STATUS_LABEL[s] ?? s}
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
      id: "assignee",
      accessorKey: "assigneeName",
      header: "Assignee",
      cell: ({ row }) =>
        row.original.assigneeName ? (
          row.original.assigneeName
        ) : (
          <span className="text-muted-foreground">Unassigned</span>
        ),
    },
    {
      id: "hours",
      accessorKey: "estimatedHours",
      header: "Hours",
      cell: ({ row }) => {
        const t = row.original;
        return (
          <div className="flex flex-col">
            <span className="font-medium">
              {t.loggedHours} / {t.estimatedHours}h
            </span>
            <span className="text-xs text-muted-foreground">
              {t.estimatedHours > 0
                ? `${Math.min(100, Math.round((t.loggedHours / t.estimatedHours) * 100))}% logged`
                : "—"}
            </span>
          </div>
        );
      },
    },
    {
      id: "dueDate",
      accessorKey: "dueDate",
      header: "Due",
      cell: ({ row }) =>
        row.original.dueDate ? (
          formatDate(row.original.dueDate)
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      id: "actions",
      cell: ({ row }) => {
        const t = row.original;
        if (!canUpdate && !canDelete) return null;
        const canMove = canUpdate && t.status !== "done" && t.status !== "cancelled";
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="relative size-8 after:absolute after:-inset-2 after:content-['']"
                aria-label={`Open menu for task ${t.title}`}
              >
                <MoreHorizontal aria-hidden="true" className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem asChild>
                <Link href={`/dashboard/work/projects/${t.projectId}`}>
                  Open project
                </Link>
              </DropdownMenuItem>
              {onLogTime && (
                <DropdownMenuItem onClick={() => onLogTime(t)}>
                  <Clock aria-hidden="true" className="size-3.5" />
                  Log time
                </DropdownMenuItem>
              )}
              {canMove && t.status !== "in_progress" && (
                <DropdownMenuItem
                  onClick={() => updateStatus(t.id, "in_progress", t.title)}
                >
                  Mark in progress
                </DropdownMenuItem>
              )}
              {canMove && t.status !== "in_review" && (
                <DropdownMenuItem
                  onClick={() => updateStatus(t.id, "in_review", t.title)}
                >
                  Send to review
                </DropdownMenuItem>
              )}
              {canMove && t.status !== "done" && (
                <DropdownMenuItem onClick={() => updateStatus(t.id, "done", t.title)}>
                  Mark done
                </DropdownMenuItem>
              )}
              {canDelete && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onClick={() => deleteTask(t.id, t.title)}
                  >
                    <Trash2 aria-hidden="true" className="size-3.5" />
                    Delete task
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];
}

export const taskColumns: ColumnDef<TaskRow>[] = createTaskColumns({
  canUpdate: true,
  canDelete: true,
});
