"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { RowActions } from "@/components/data-table/row-actions";
import { formatRelativeTime } from "@/lib/format";

export type UserRow = {
  id: string;
  name: string;
  email: string;
  role: "admin" | "member" | "viewer";
  permissionRoleId: string | null;
  permissionRoleName: string | null;
  mustResetPassword: boolean;
  lastLoginAt: Date | number | string | null;
  failedLoginCount: number;
  lockedUntil: Date | number | string | null;
  createdAt: Date | number | string;
};

async function patchUser(id: string, body: Record<string, unknown>) {
  const res = await fetch(`/api/users/${id}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error ?? "Request failed");
  }
}

async function forceReset(row: UserRow) {
  if (!window.confirm(`Force a password reset for ${row.email}?`)) return;
  try {
    await patchUser(row.id, { mustResetPassword: true });
    toast.success("Password reset required", { description: row.email });
    window.location.reload();
  } catch (err) {
    toast.error("Reset failed", {
      description: err instanceof Error ? err.message : "Unknown error",
    });
  }
}

async function unlock(row: UserRow) {
  try {
    await patchUser(row.id, { lockedUntil: null, failedLoginCount: 0 });
    toast.success("Account unlocked", { description: row.email });
    window.location.reload();
  } catch (err) {
    toast.error("Unlock failed", {
      description: err instanceof Error ? err.message : "Unknown error",
    });
  }
}

async function removeUser(row: UserRow) {
  if (!window.confirm(`Delete user "${row.name}" (${row.email})?`)) return;
  try {
    const res = await fetch(`/api/users/${row.id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error ?? "Request failed");
    }
    toast.success("User deleted", { description: row.email });
    window.location.reload();
  } catch (err) {
    toast.error("Delete failed", {
      description: err instanceof Error ? err.message : "Unknown error",
    });
  }
}

function isLocked(row: UserRow): boolean {
  if (!row.lockedUntil) return false;
  return new Date(row.lockedUntil).getTime() > Date.now();
}

export function createUserColumns(
  onEdit: (row: UserRow) => void,
  permissions: { canUpdate: boolean; canDelete: boolean } = {
    canUpdate: true,
    canDelete: true,
  },
): ColumnDef<UserRow>[] {
  return [
    {
      accessorKey: "name",
      header: "User",
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span className="font-medium">{row.original.name}</span>
          <span className="text-xs text-muted-foreground">
            {row.original.email}
          </span>
        </div>
      ),
    },
    {
      accessorKey: "role",
      header: "Role",
      cell: ({ row }) => (
        <Badge variant={row.original.role === "admin" ? "info" : "secondary"}>
          {row.original.role}
        </Badge>
      ),
    },
    {
      accessorKey: "permissionRoleName",
      header: "Access role",
      cell: ({ row }) =>
        row.original.permissionRoleName ? (
          <Badge variant="outline">{row.original.permissionRoleName}</Badge>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
    {
      accessorKey: "lastLoginAt",
      header: "Last login",
      cell: ({ row }) => {
        const v = row.original.lastLoginAt;
        return v ? (
          <span title={String(new Date(v).toISOString())}>
            {formatRelativeTime(v)}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">Never</span>
        );
      },
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => {
        const r = row.original;
        if (isLocked(r)) {
          return <Badge variant="destructive">Locked</Badge>;
        }
        if (r.mustResetPassword) {
          return <Badge variant="warning">Reset required</Badge>;
        }
        return <Badge variant="secondary">Active</Badge>;
      },
    },
    {
      id: "actions",
      cell: ({ row }) => {
        const r = row.original;
        if (!permissions.canUpdate && !permissions.canDelete) return null;
        const items: Parameters<typeof RowActions>[0]["items"] = [];
        if (permissions.canUpdate) {
          items.push(
            { kind: "item", label: "Edit", onSelect: () => onEdit(r) },
            { kind: "item", label: "Force password reset", onSelect: () => forceReset(r) },
          );
          if (isLocked(r)) items.push({ kind: "item", label: "Unlock", onSelect: () => unlock(r) });
        }
        if (permissions.canDelete) {
          if (items.length > 0) items.push({ kind: "separator" });
          items.push({
            kind: "item",
            label: "Delete",
            destructive: true,
            onSelect: () => removeUser(r),
          });
        }
        return <RowActions label={`Open menu for ${r.name}`} items={items} />;
      },
    },
  ];
}