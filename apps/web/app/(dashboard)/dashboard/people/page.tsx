import type { Metadata } from "next";
import { Plus, Users, UserCheck, Clock, UserPlus } from "lucide-react";
import { db, schema } from "@/lib/db";
import { desc, eq, sql, and } from "drizzle-orm";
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
  employeeColumns,
  type EmployeeRow,
} from "@/components/data-table/columns/employees-columns";
import { EmployeeForm } from "@/components/hris/employee-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "People",
  description: "Manage employees, their departments, roles, and reporting lines.",
};

export default async function PeoplePage() {
  // eslint-disable-next-line react-hooks/purity -- request-time in server component
  const thirtyDaysAgoTimestamp = Math.floor(Date.now() / 1000) - 30 * 24 * 60 * 60;
  const thirtyDaysAgo = new Date(thirtyDaysAgoTimestamp * 1000);

  const [employeeRows, departments, roles, managers, totals] = await Promise.all([
    db
      .select({
        id: schema.employees.id,
        firstName: schema.employees.firstName,
        lastName: schema.employees.lastName,
        email: schema.employees.email,
        avatarUrl: schema.employees.avatarUrl,
        employeeNumber: schema.employees.employeeNumber,
        title: schema.employees.title,
        status: schema.employees.status,
        employmentType: schema.employees.employmentType,
        hireDate: schema.employees.hireDate,
        departmentId: schema.employees.departmentId,
        departmentName: schema.departments.name,
        roleId: schema.employees.roleId,
        roleName: schema.roles.name,
        roleLevel: schema.roles.level,
        managerId: schema.employees.managerId,
        managerName: sql<string | null>`(SELECT e2.first_name || ' ' || e2.last_name FROM employees e2 WHERE e2.id = ${schema.employees.managerId})`,
      })
      .from(schema.employees)
      .leftJoin(schema.departments, eq(schema.departments.id, schema.employees.departmentId))
      .leftJoin(schema.roles, eq(schema.roles.id, schema.employees.roleId))
      .orderBy(desc(schema.employees.createdAt)),
    db.select({ id: schema.departments.id, name: schema.departments.name }).from(schema.departments).orderBy(schema.departments.name),
    db.select({ id: schema.roles.id, name: schema.roles.name, level: schema.roles.level }).from(schema.roles).orderBy(desc(schema.roles.level)),
    db
      .select({
        id: schema.employees.id,
        name: sql<string>`${schema.employees.firstName} || ' ' || ${schema.employees.lastName}`,
      })
      .from(schema.employees)
      .orderBy(schema.employees.firstName),
    db
      .select({
        total: sql<number>`COUNT(*)`,
        active: sql<number>`SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END)`,
        onLeave: sql<number>`SUM(CASE WHEN status = 'on_leave' THEN 1 ELSE 0 END)`,
        newHires: sql<number>`SUM(CASE WHEN hire_date >= ${Math.floor(thirtyDaysAgo.getTime() / 1000)} THEN 1 ELSE 0 END)`,
      })
      .from(schema.employees),
  ]);

  const data: EmployeeRow[] = employeeRows.map((r) => ({
    ...r,
    managerName: r.managerName,
  }));

  const counts = totals[0] ?? { total: 0, active: 0, onLeave: 0, newHires: 0 };

  return (
    <div className="enter-up space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1
            tabIndex={-1}
            className="text-2xl font-semibold tracking-tight focus:outline-none"
          >
            People
          </h1>
          <p className="text-sm text-muted-foreground">
            Directory of every employee, their department, role, and reporting line.
          </p>
        </div>
        <Sheet>
          <SheetTrigger asChild>
            <Button>
              <Plus aria-hidden="true" className="size-4" />
              Add employee
            </Button>
          </SheetTrigger>
          <SheetContent className="w-full sm:max-w-xl overflow-y-auto">
            <SheetHeader>
              <SheetTitle>New employee</SheetTitle>
              <SheetDescription>
                Add a new hire to the directory. They will appear in the table below.
              </SheetDescription>
            </SheetHeader>
            <div className="mt-4">
              <EmployeeForm
                mode="create"
                departments={departments.map((d) => ({ id: d.id, label: d.name }))}
                roles={roles.map((r) => ({ id: r.id, label: `L${r.level} · ${r.name}` }))}
                managers={managers.map((m) => ({ id: m.id, label: m.name }))}
              />
            </div>
          </SheetContent>
        </Sheet>
      </div>

      <div className="stagger grid gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total headcount"
          value={String(counts.total ?? 0)}
          description="All employees, any status"
          icon={Users}
        />
        <StatCard
          title="Active"
          value={String(counts.active ?? 0)}
          description="Currently working"
          icon={UserCheck}
        />
        <StatCard
          title="On leave"
          value={String(counts.onLeave ?? 0)}
          description="Out of office"
          icon={Clock}
        />
        <StatCard
          title="New this month"
          value={String(counts.newHires ?? 0)}
          description="Hired in the last 30 days"
          icon={UserPlus}
        />
      </div>

      <DataTable
        columns={employeeColumns}
        data={data}
        searchKey="firstName"
        searchPlaceholder="Search by name, email, or title…"
        caption="Employees with role, department, status, hire date, and manager."
        columnLabels={{
          firstName: "Employee",
          title: "Title",
          departmentName: "Department",
          roleName: "Role",
          status: "Status",
          hireDate: "Hired",
          managerName: "Manager",
          actions: "Actions",
        }}
        emptyState={{
          title: "No employees yet",
          description: "Add your first hire to get the directory started.",
        }}
      />
    </div>
  );
}
