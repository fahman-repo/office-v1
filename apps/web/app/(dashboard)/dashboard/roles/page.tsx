import type { Metadata } from "next";
import { Plus, ShieldCheck, Lock } from "lucide-react";
import { db, schema } from "@/lib/db";
import { desc, sql } from "drizzle-orm";
import { DataTable } from "@/components/data-table/data-table";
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
import {
  roleColumns,
  type RoleRow,
} from "@/components/data-table/columns/roles-columns";
import { RoleForm } from "@/components/hris/role-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Roles",
  description: "Job levels and role definitions used to classify employees.",
};

export default async function RolesPage() {
  const [rows, totals] = await Promise.all([
    db
      .select({
        id: schema.roles.id,
        name: schema.roles.name,
        description: schema.roles.description,
        level: schema.roles.level,
        isSystem: schema.roles.isSystem,
        employeeCount: sql<number>`(SELECT COUNT(*) FROM employees WHERE role_id = ${schema.roles.id})`,
      })
      .from(schema.roles)
      .orderBy(desc(schema.roles.level)),
    db
      .select({
        total: sql<number>`COUNT(*)`,
        system: sql<number>`SUM(CASE WHEN is_system = 1 THEN 1 ELSE 0 END)`,
      })
      .from(schema.roles),
  ]);

  const data: RoleRow[] = rows;
  const stats = totals[0] ?? { total: 0, system: 0 };

  return (
    <div className="enter-up space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1
            tabIndex={-1}
            className="text-2xl font-semibold tracking-tight focus:outline-none"
          >
            Roles
          </h1>
          <p className="text-sm text-muted-foreground">
            Classify employees by level. System roles (e.g. C-Suite) cannot be deleted.
          </p>
        </div>
        <Sheet>
          <SheetTrigger asChild>
            <Button>
              <Plus aria-hidden="true" className="size-4" />
              New role
            </Button>
          </SheetTrigger>
          <SheetContent className="w-full sm:max-w-md overflow-y-auto">
            <SheetHeader>
              <SheetTitle>New role</SheetTitle>
              <SheetDescription>
                Define a role and its seniority level.
              </SheetDescription>
            </SheetHeader>
            <div className="mt-4">
              <RoleForm mode="create" />
            </div>
          </SheetContent>
        </Sheet>
      </div>

      <div className="stagger grid gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Roles"
          value={String(stats.total ?? 0)}
          description="All"
          icon={ShieldCheck}
        />
        <StatCard
          title="System roles"
          value={String(stats.system ?? 0)}
          description="Locked"
          icon={Lock}
        />
      </div>

      <DataTable
        columns={roleColumns}
        data={data}
        searchKey="name"
        searchPlaceholder="Search roles…"
        caption="Roles with level, type, and employee count."
        columnLabels={{
          name: "Role",
          level: "Level",
          isSystem: "Type",
          employeeCount: "Employees",
          actions: "Actions",
        }}
        emptyState={{
          title: "No roles yet",
          description: "Create your first role to start classifying employees.",
        }}
      />
    </div>
  );
}
