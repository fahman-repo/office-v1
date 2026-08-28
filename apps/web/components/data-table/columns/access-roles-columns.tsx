"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { Lock } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { RowActions } from "@/components/data-table/row-actions";

export type AccessRoleRow = {
  id: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  userCount: number;
  permissionCount: number;
};

async function removeRole(row: AccessRoleRow) {
  if (row.isSystem) {
    toast.error("Cannot delete", {
      description: `"${row.name}" is a system role and cannot be removed.`,
    });
    return;
  }
  if (row.userCount > 0) {
    toast.error("Cannot delete", {
      description: `${row.userCount} user(s) still use the "${row.name}" role.`,
    });
    return;
  }
  if (!window.confirm(`Delete access role "${row.name}"?`)) return;
  try {
    const res = await fetch(`/api/access-roles/${row.id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error ?? "Request failed");
    }
    toast.success(`Access role deleted: ${row.name}`);
    window.location.reload();
  } catch (err) {
    toast.error("Delete failed", {
      description: err instanceof Error ? err.message : "Unknown error",
    });
  }
}

export function createAccessRoleColumns(
  onEdit: (row: AccessRoleRow) => void,
  permissions: { canUpdate: boolean; canDelete: boolean } = {
    canUpdate: true,
    canDelete: true,
  },
): ColumnDef<AccessRoleRow>[] {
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
      accessorKey: "userCount",
      header: "Users",
      cell: ({ row }) => (
        <Badge variant="secondary">{row.original.userCount}</Badge>
      ),
    },
    {
      accessorKey: "permissionCount",
      header: "Permissions",
      cell: ({ row }) => (
        <span className="tabular-nums text-sm">
          {row.original.permissionCount}{" "}
          <span className="text-xs text-muted-foreground">
            grant{row.original.permissionCount === 1 ? "" : "s"}
          </span>
        </span>
      ),
    },
    {
      id: "actions",
      cell: ({ row }) => {
        const r = row.original;
        if (!permissions.canUpdate && !permissions.canDelete) return null;
        const items: Parameters<typeof RowActions>[0]["items"] = [];
        if (permissions.canUpdate) items.push({ kind: "item", label: "Edit", onSelect: () => onEdit(r) });
        if (permissions.canDelete) {
          if (items.length > 0) items.push({ kind: "separator" });
          items.push({
            kind: "item",
            label: r.isSystem || r.userCount > 0 ? "Delete (locked)" : "Delete",
            destructive: true,
            onSelect: () => removeRole(r),
          });
        }
        return <RowActions label={`Open menu for ${r.name}`} items={items} />;
      },
    },
  ];
}