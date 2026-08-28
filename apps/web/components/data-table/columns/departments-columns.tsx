"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { MoreHorizontal, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type DepartmentRow = {
  id: string;
  name: string;
  description: string | null;
  parentId: string | null;
  parentName: string | null;
  headEmployeeId: string | null;
  headName: string | null;
  employeeCount: number;
};

async function deleteDepartment(id: string, name: string, count: number) {
  if (count > 0) {
    toast.error("Cannot delete", {
      description: `${count} employees are still assigned to "${name}".`,
    });
    return;
  }
  if (!window.confirm(`Delete department "${name}"?`)) return;
  try {
    const res = await fetch(`/api/departments/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error ?? "Request failed");
    }
    toast.success(`Department deleted: ${name}`);
    if (typeof window !== "undefined") window.location.reload();
  } catch (err) {
    toast.error("Delete failed", {
      description: err instanceof Error ? err.message : "Unknown error",
    });
  }
}

export function createDepartmentColumns({
  canUpdate,
  canDelete,
}: {
  canUpdate: boolean;
  canDelete: boolean;
}): ColumnDef<DepartmentRow>[] {
  return [
  {
    accessorKey: "name",
    header: "Department",
    cell: ({ row }) => (
      <div className="flex flex-col">
        <span className="font-medium">{row.original.name}</span>
        {row.original.description && (
          <span className="text-xs text-muted-foreground">
            {row.original.description}
          </span>
        )}
      </div>
    ),
  },
  {
    accessorKey: "parentName",
    header: "Parent",
    cell: ({ row }) =>
      row.original.parentName ? (
        row.original.parentName
      ) : (
        <span className="text-muted-foreground">—</span>
      ),
  },
  {
    accessorKey: "headName",
    header: "Head",
    cell: ({ row }) =>
      row.original.headName ? (
        row.original.headName
      ) : (
        <span className="text-muted-foreground">—</span>
      ),
  },
  {
    accessorKey: "employeeCount",
    header: "Headcount",
    cell: ({ row }) => (
      <Badge variant="secondary">{row.original.employeeCount}</Badge>
    ),
  },
  {
    id: "actions",
    cell: ({ row }) => {
      const d = row.original;
      if (!canUpdate && !canDelete) return null;
      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="relative size-8 after:absolute after:-inset-2 after:content-['']"
              aria-label={`Open menu for ${d.name}`}
            >
              <MoreHorizontal aria-hidden="true" className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {canUpdate && (
              <DropdownMenuItem
                onClick={() =>
                  toast.info("Coming soon", {
                    description: `Editing "${d.name}" is on the roadmap.`,
                  })
                }
              >
                Edit
              </DropdownMenuItem>
            )}
            {canDelete && (
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onClick={() => deleteDepartment(d.id, d.name, d.employeeCount)}
              >
                <Trash2 aria-hidden="true" className="size-3.5" />
                Delete
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      );
    },
  },
];
}

// Backwards-compatible alias. New consumers should use `createDepartmentColumns`.
export const departmentColumns: ColumnDef<DepartmentRow>[] = createDepartmentColumns({
  canUpdate: true,
  canDelete: true,
});
