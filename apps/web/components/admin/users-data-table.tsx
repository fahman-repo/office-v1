"use client";

import * as React from "react";
import { DataTable } from "@/components/data-table/data-table";
import {
  createUserColumns,
  type UserRow,
} from "@/components/data-table/columns/users-columns";
import { UserForm } from "@/components/admin/user-form";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

type PermissionRoleOption = { id: string; name: string };

export function UsersDataTable({
  rows,
  roles,
  canUpdate,
  canDelete,
}: {
  rows: UserRow[];
  roles: PermissionRoleOption[];
  canUpdate: boolean;
  canDelete: boolean;
}) {
  const [editTarget, setEditTarget] = React.useState<UserRow | null>(null);
  const columns = React.useMemo(
    () => createUserColumns(setEditTarget, { canUpdate, canDelete }),
    [canUpdate, canDelete],
  );

  return (
    <>
      <DataTable
        columns={columns}
        data={rows}
        searchKey="name"
        searchPlaceholder="Search by name or email…"
        caption="Every account, its role, access role, and login status."
        columnLabels={{
          name: "User",
          role: "Role",
          permissionRoleName: "Access role",
          lastLoginAt: "Last login",
          status: "Status",
          actions: "Actions",
        }}
        emptyState={{
          title: "No users yet",
          description: "Create your first user account to get started.",
        }}
      />
      <Sheet open={!!editTarget} onOpenChange={(open) => !open && setEditTarget(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>Edit user</SheetTitle>
            <SheetDescription>
              Update account details and access.
            </SheetDescription>
          </SheetHeader>
          {editTarget && (
            <div className="mt-4">
              <UserForm
                mode="edit"
                initial={{
                  id: editTarget.id,
                  name: editTarget.name,
                  email: editTarget.email,
                  role: editTarget.role,
                  permissionRoleId: editTarget.permissionRoleId,
                  mustResetPassword: editTarget.mustResetPassword,
                }}
                roles={roles}
                onDone={() => setEditTarget(null)}
              />
            </div>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}