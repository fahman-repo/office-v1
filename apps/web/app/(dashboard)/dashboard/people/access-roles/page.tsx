import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Plus, ShieldCheck, Lock, Users } from "lucide-react";
import { db, schema } from "@/lib/db";
import { desc, sql } from "drizzle-orm";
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
import { AccessRoleForm } from "@/components/admin/access-role-form";
import { AccessRolesDataTable } from "@/components/admin/access-roles-data-table";
import type { AccessRoleRow } from "@/components/data-table/columns/access-roles-columns";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Access Roles",
  description: "Define roles and the permissions each one grants.",
};

export default async function AccessRolesPage() {
  const user = await getCurrentUser();
  if (!user || !(await canView(user, "access_roles"))) {
    notFound();
  }
  const perms = await resolveAdminOnly(user, "access_roles");

  const [rows, totals] = await Promise.all([
    db
      .select({
        id: schema.permissionRoles.id,
        name: schema.permissionRoles.name,
        description: schema.permissionRoles.description,
        isSystem: schema.permissionRoles.isSystem,
        userCount: sql<number>`(SELECT COUNT(*) FROM users WHERE permission_role_id = ${schema.permissionRoles.id})`,
        permissionCount: sql<number>`(SELECT COUNT(*) FROM permissions WHERE role_id = ${schema.permissionRoles.id})`,
      })
      .from(schema.permissionRoles)
      .orderBy(desc(schema.permissionRoles.isSystem), schema.permissionRoles.name),
    db
      .select({
        total: sql<number>`COUNT(*)`,
        system: sql<number>`SUM(CASE WHEN is_system = 1 THEN 1 ELSE 0 END)`,
        covered: sql<number>`SUM((SELECT COUNT(*) FROM users WHERE permission_role_id = ${schema.permissionRoles.id}))`,
      })
      .from(schema.permissionRoles),
  ]);

  const data: AccessRoleRow[] = rows;
  const stats = totals[0] ?? { total: 0, system: 0, covered: 0 };

  return (
    <div className="enter-up space-y-4">
      <PageHeader
        title="Access Roles"
        description="Define roles and the resource permissions each one grants."
        action={
          perms.canCreate ? (
            <Sheet>
              <SheetTrigger asChild>
                <Button>
                  <Plus aria-hidden="true" className="size-4" />
                  New access role
                </Button>
              </SheetTrigger>
              <SheetContent className="w-full overflow-y-auto sm:max-w-2xl">
                <SheetHeader>
                  <SheetTitle>New access role</SheetTitle>
                  <SheetDescription>
                    Name the role and pick the resources and actions it can access.
                  </SheetDescription>
                </SheetHeader>
                <div className="mt-4">
                  <AccessRoleForm mode="create" />
                </div>
              </SheetContent>
            </Sheet>
          ) : null
        }
      />

      <div className="stagger grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
        <StatCard title="Access roles" value={String(stats.total ?? 0)} icon={ShieldCheck} />
        <StatCard title="System roles" value={String(stats.system ?? 0)} icon={Lock} />
        <StatCard title="Users covered" value={String(stats.covered ?? 0)} icon={Users} />
      </div>

      <AccessRolesDataTable
        rows={data}
        canUpdate={perms.canUpdate}
        canDelete={perms.canDelete}
      />
    </div>
  );
}