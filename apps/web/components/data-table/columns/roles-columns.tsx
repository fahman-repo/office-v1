"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { MoreHorizontal, Trash2, Lock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type RoleRow = {
  id: string;
  name: string;
  description: string | null;
  level: number;
  isSystem: boolean;
  employeeCount: number;
};

async function deleteRole(id: string, name: string, isSystem: boolean, count: number) {
  if (isSystem) {
    toast.error("Cannot delete", {
      description: `"${name}" is a system role and cannot be removed.`,
    });
    return;
  }
  if (count > 0) {
    toast.error("Cannot delete", {
      description: `${count} employees still use the "${name}" role.`,
    });
    return;
  }
  if (!window.confirm(`Delete role "${name}"?`)) return;
  try {
    const res = await fetch(`/api/roles/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error ?? "Request failed");
    }
    toast.success(`Role deleted: ${name}`);
    if (typeof window !== "undefined") window.location.reload();
  } catch (err) {
    toast.error("Delete failed", {
      description: err instanceof Error ? err.message : "Unknown error",
    });
  }
}

export function createRoleColumns({
  canUpdate,
  canDelete,
}: {
  canUpdate: boolean;
  canDelete: boolean;
}): ColumnDef<RoleRow>[] {
  return [
  {
    accessorKey: "name",
    header: "Role",
    cell: ({ row }) => (
      <div className="flex flex-col">
        <span className="font-medium">{row.original.name}</span>
        {row.original.description && (
          <span className="line-clamp-1 text-xs text-muted-foreground">
            {row.original.description}
          </span>
        )}
      </div>
    ),
  },
  {
    accessorKey: "level",
    header: "Level",
    cell: ({ row }) => <Badge variant="secondary">L{row.original.level}</Badge>,
  },
  {
    accessorKey: "isSystem",
    header: "Type",
    cell: ({ row }) =>
      row.original.isSystem ? (
        <Badge variant="info" className="gap-1">
          <Lock aria-hidden="true" className="size-3" />
          System
        </Badge>
      ) : (
        <Badge variant="outline">Custom</Badge>
      ),
  },
  {
    accessorKey: "employeeCount",
    header: "Employees",
    cell: ({ row }) => (
      <Badge variant="secondary">{row.original.employeeCount}</Badge>
    ),
  },
  {
    id: "actions",
    cell: ({ row }) => {
      const r = row.original;
      if (!canUpdate && !canDelete) return null;
      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="relative size-8 after:absolute after:-inset-2 after:content-['']"
              aria-label={`Open menu for ${r.name}`}
            >
              <MoreHorizontal aria-hidden="true" className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {canUpdate && (
              <DropdownMenuItem
                onClick={() =>
                  toast.info("Coming soon", {
                    description: `Editing "${r.name}" is on the roadmap.`,
                  })
                }
              >
                Edit
              </DropdownMenuItem>
            )}
            {canDelete && (
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                disabled={r.isSystem}
                onClick={() => deleteRole(r.id, r.name, r.isSystem, r.employeeCount)}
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

// Backwards-compatible alias. New consumers should use `createRoleColumns`.
export const roleColumns: ColumnDef<RoleRow>[] = createRoleColumns({
  canUpdate: true,
  canDelete: true,
});
