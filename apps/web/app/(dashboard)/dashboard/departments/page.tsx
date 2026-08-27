import type { Metadata } from "next";
import { Plus, Network, Building2 } from "lucide-react";
import { db, schema } from "@/lib/db";
import { sql } from "drizzle-orm";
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
  departmentColumns,
  type DepartmentRow,
} from "@/components/data-table/columns/departments-columns";
import { DepartmentForm } from "@/components/hris/department-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Departments",
  description: "Organizational departments and their reporting hierarchy.",
};

export default async function DepartmentsPage() {
  const [rows, allDepts, totals, heads] = await Promise.all([
    db
      .select({
        id: schema.departments.id,
        name: schema.departments.name,
        description: schema.departments.description,
        parentId: schema.departments.parentId,
        headEmployeeId: schema.departments.headEmployeeId,
        parentName: sql<string | null>`(SELECT d2.name FROM departments d2 WHERE d2.id = ${schema.departments.parentId})`,
        headName: sql<string | null>`(SELECT e.first_name || ' ' || e.last_name FROM employees e WHERE e.id = ${schema.departments.headEmployeeId})`,
        employeeCount: sql<number>`(SELECT COUNT(*) FROM employees WHERE department_id = ${schema.departments.id})`,
      })
      .from(schema.departments)
      .orderBy(schema.departments.name),
    db
      .select({ id: schema.departments.id, name: schema.departments.name })
      .from(schema.departments)
      .orderBy(schema.departments.name),
    db
      .select({
        total: sql<number>`COUNT(*)`,
        topLevel: sql<number>`SUM(CASE WHEN parent_id IS NULL THEN 1 ELSE 0 END)`,
      })
      .from(schema.departments),
    db
      .select({
        id: schema.employees.id,
        name: sql<string>`${schema.employees.firstName} || ' ' || ${schema.employees.lastName}`,
      })
      .from(schema.employees)
      .orderBy(schema.employees.firstName),
  ]);

  const data: DepartmentRow[] = rows;
  const stats = totals[0] ?? { total: 0, topLevel: 0 };

  return (
    <div className="enter-up space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1
            tabIndex={-1}
            className="text-2xl font-semibold tracking-tight focus:outline-none"
          >
            Departments
          </h1>
          <p className="text-sm text-muted-foreground">
            Group employees into departments and sub-teams. Department heads appear in profiles.
          </p>
        </div>
        <Sheet>
          <SheetTrigger asChild>
            <Button>
              <Plus aria-hidden="true" className="size-4" />
              New department
            </Button>
          </SheetTrigger>
          <SheetContent className="w-full sm:max-w-md overflow-y-auto">
            <SheetHeader>
              <SheetTitle>New department</SheetTitle>
              <SheetDescription>
                Create a department. You can assign a parent and a head later.
              </SheetDescription>
            </SheetHeader>
            <div className="mt-4">
              <DepartmentForm
                departments={allDepts}
                heads={heads}
                mode="create"
              />
            </div>
          </SheetContent>
        </Sheet>
      </div>

      <div className="stagger grid gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Departments"
          value={String(stats.total ?? 0)}
          description="All"
          icon={Building2}
        />
        <StatCard
          title="Top-level"
          value={String(stats.topLevel ?? 0)}
          description="No parent"
          icon={Network}
        />
      </div>

      <DataTable
        columns={departmentColumns}
        data={data}
        searchKey="name"
        searchPlaceholder="Search departments…"
        caption="Departments with parent, head, and headcount."
        columnLabels={{
          name: "Department",
          parentName: "Parent",
          headName: "Head",
          employeeCount: "Headcount",
          actions: "Actions",
        }}
        emptyState={{
          title: "No departments yet",
          description: "Create your first department to start grouping employees.",
        }}
      />
    </div>
  );
}
