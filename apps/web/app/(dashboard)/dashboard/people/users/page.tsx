import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Plus, Users, UserCheck, Lock, KeyRound } from "lucide-react";
import { db, schema } from "@/lib/db";
import { eq, sql, desc } from "drizzle-orm";
import { getCurrentUser } from "@/lib/session";
import { canView } from "@/lib/api-guard";
import { resolveAdminOnly } from "@/lib/permissions/page-guards";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/dashboard/stat-card";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { UserForm } from "@/components/admin/user-form";
import { UsersDataTable } from "@/components/admin/users-data-table";
import type { UserRow } from "@/components/data-table/columns/users-columns";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Users",
  description: "Manage user accounts, roles, and access.",
};

export default async function UsersPage() {
  const user = await getCurrentUser();
  if (!user || !(await canView(user, "users"))) {
    notFound();
  }
  const perms = await resolveAdminOnly(user, "users");

  const [rows, permissionRoles, totals] = await Promise.all([
    db
      .select({
        id: schema.users.id,
        name: schema.users.name,
        email: schema.users.email,
        role: schema.users.role,
        permissionRoleId: schema.users.permissionRoleId,
        permissionRoleName: schema.permissionRoles.name,
        mustResetPassword: schema.users.mustResetPassword,
        lastLoginAt: schema.users.lastLoginAt,
        failedLoginCount: schema.users.failedLoginCount,
        lockedUntil: schema.users.lockedUntil,
        createdAt: schema.users.createdAt,
      })
      .from(schema.users)
      .leftJoin(
        schema.permissionRoles,
        eq(schema.permissionRoles.id, schema.users.permissionRoleId),
      )
      .orderBy(desc(schema.users.createdAt)),
    db
      .select({ id: schema.permissionRoles.id, name: schema.permissionRoles.name })
      .from(schema.permissionRoles)
      .orderBy(schema.permissionRoles.name),
    db
      .select({
        total: sql<number>`COUNT(*)`,
        locked: sql<number>`SUM(CASE WHEN locked_until IS NOT NULL AND locked_until > unixepoch() THEN 1 ELSE 0 END)`,
        resetRequired: sql<number>`SUM(CASE WHEN must_reset_password = 1 THEN 1 ELSE 0 END)`,
      })
      .from(schema.users),
  ]);

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const data: UserRow[] = rows.map((r) => ({ ...r, role: r.role as UserRow["role"] }));
  const stats = totals[0] ?? { total: 0, locked: 0, resetRequired: 0 };

  const activeToday = rows.filter(
    (r) => r.lastLoginAt && new Date(r.lastLoginAt) >= todayStart,
  ).length;

  return (
    <div className="enter-up space-y-4">
      <PageHeader
        title="Users"
        description="Manage user accounts, their roles, and access levels."
        action={
          perms.canCreate ? (
            <Sheet>
              <SheetTrigger asChild>
                <Button>
                  <Plus aria-hidden="true" className="size-4" />
                  Add user
                </Button>
              </SheetTrigger>
              <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
                <SheetHeader>
                  <SheetTitle>New user</SheetTitle>
                  <SheetDescription>
                    Create an account. The user will sign in with the temporary
                    password below.
                  </SheetDescription>
                </SheetHeader>
                <div className="mt-4">
                  <UserForm
                    mode="create"
                    roles={permissionRoles.map((r) => ({ id: r.id, name: r.name }))}
                  />
                </div>
              </SheetContent>
            </Sheet>
          ) : null
        }
      />

      <div className="stagger grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
        <StatCard title="Total users" value={String(stats.total ?? 0)} icon={Users} />
        <StatCard title="Active today" value={String(activeToday)} icon={UserCheck} />
        <StatCard title="Locked" value={String(stats.locked ?? 0)} icon={Lock} />
        <StatCard
          title="Reset required"
          value={String(stats.resetRequired ?? 0)}
          icon={KeyRound}
        />
      </div>

      <UsersDataTable
        rows={data}
        roles={permissionRoles.map((r) => ({ id: r.id, name: r.name }))}
        canUpdate={perms.canUpdate}
        canDelete={perms.canDelete}
      />
    </div>
  );
}