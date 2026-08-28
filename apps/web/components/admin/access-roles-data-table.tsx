"use client";

import * as React from "react";
import { DataTable } from "@/components/data-table/data-table";
import {
  createAccessRoleColumns,
  type AccessRoleRow,
} from "@/components/data-table/columns/access-roles-columns";
import { AccessRoleForm } from "@/components/admin/access-role-form";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { ResourceAction } from "@/lib/permissions/catalog";

type EditState = AccessRoleRow & { permissions: ResourceAction[] };

export function AccessRolesDataTable({
  rows,
  canUpdate,
  canDelete,
}: {
  rows: AccessRoleRow[];
  canUpdate: boolean;
  canDelete: boolean;
}) {
  const [editTarget, setEditTarget] = React.useState<EditState | null>(null);
  const [loading, setLoading] = React.useState(false);
  const columns = React.useMemo(
    () => createAccessRoleColumns((row) => openEdit(row), { canUpdate, canDelete }),
    [canUpdate, canDelete],
  );

  async function openEdit(row: AccessRoleRow) {
    setLoading(true);
    setEditTarget({ ...row, permissions: [] });
    try {
      const res = await fetch(`/api/access-roles/${row.id}`);
      if (!res.ok) throw new Error("Failed to load role");
      const data = (await res.json()) as { role: AccessRoleRow; permissions: string[] };
      setEditTarget({
        ...row,
        permissions: data.permissions as ResourceAction[],
      });
    } catch (err) {
      console.error(err);
      setEditTarget(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <DataTable
        columns={columns}
        data={rows}
        searchKey="name"
        searchPlaceholder="Search access roles…"
        caption="Permission roles with their user and grant counts."
        columnLabels={{
          name: "Role",
          isSystem: "Type",
          userCount: "Users",
          permissionCount: "Permissions",
          actions: "Actions",
        }}
        emptyState={{
          title: "No access roles yet",
          description: "Create your first access role to start granting permissions.",
        }}
      />
      <Sheet open={!!editTarget} onOpenChange={(open) => !open && setEditTarget(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-2xl">
          <SheetHeader>
            <SheetTitle>Edit access role</SheetTitle>
            <SheetDescription>
              Update the role, its description, and its permission grants.
            </SheetDescription>
          </SheetHeader>
          {editTarget && (
            <div className="mt-4">
              {loading ? (
                <p className="text-sm text-muted-foreground">Loading permissions…</p>
              ) : (
                <AccessRoleForm
                  mode="edit"
                  initial={{
                    id: editTarget.id,
                    name: editTarget.name,
                    description: editTarget.description,
                    isSystem: editTarget.isSystem,
                    permissions: editTarget.permissions,
                  }}
                  onDone={() => setEditTarget(null)}
                />
              )}
            </div>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}