import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { DataTable } from "@/components/data-table/data-table";
import { PlanStatusBadge } from "@/components/onboarding/plan-status-badge";
import { Progress } from "@/components/ui/progress";
import { formatDate } from "@/lib/format";
import type { ColumnDef } from "@tanstack/react-table";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Onboarding plans",
  description: "Track every onboarding plan across new hires.",
};

type Row = {
  id: string;
  status: string;
  startDate: Date;
  completedAt: Date | null;
  targetCompletionDate: Date | null;
  employeeId: string;
  employeeFirstName: string | null;
  employeeLastName: string | null;
  employeeNumber: string | null;
  templateId: string | null;
  templateName: string | null;
  totalTasks: number;
  completedTasks: number;
  skippedTasks: number;
};

export default async function PlansListPage() {
  const rows = await db
    .select({
      id: schema.onboardingPlans.id,
      status: schema.onboardingPlans.status,
      startDate: schema.onboardingPlans.startDate,
      completedAt: schema.onboardingPlans.completedAt,
      targetCompletionDate: schema.onboardingPlans.targetCompletionDate,
      employeeId: schema.onboardingPlans.employeeId,
      employeeFirstName: schema.employees.firstName,
      employeeLastName: schema.employees.lastName,
      employeeNumber: schema.employees.employeeNumber,
      templateId: schema.onboardingPlans.templateId,
      templateName: schema.onboardingTemplates.name,
      totalTasks: sql<number>`(SELECT COUNT(*) FROM onboarding_plan_tasks t WHERE t.plan_id = ${schema.onboardingPlans.id})`,
      completedTasks: sql<number>`(SELECT COUNT(*) FROM onboarding_plan_tasks t WHERE t.plan_id = ${schema.onboardingPlans.id} AND t.status = 'completed')`,
      skippedTasks: sql<number>`(SELECT COUNT(*) FROM onboarding_plan_tasks t WHERE t.plan_id = ${schema.onboardingPlans.id} AND t.status = 'skipped')`,
    })
    .from(schema.onboardingPlans)
    .leftJoin(
      schema.employees,
      eq(schema.employees.id, schema.onboardingPlans.employeeId),
    )
    .leftJoin(
      schema.onboardingTemplates,
      eq(schema.onboardingTemplates.id, schema.onboardingPlans.templateId),
    )
    .orderBy(desc(schema.onboardingPlans.createdAt));

  const columns: ColumnDef<Row>[] = [
    {
      id: "employee",
      header: "Employee",
      cell: ({ row }) => {
        const r = row.original;
        return (
          <Link
            href={`/dashboard/onboarding/plans/${r.id}`}
            className="font-medium hover:underline"
          >
            {r.employeeFirstName} {r.employeeLastName}
          </Link>
        );
      },
    },
    {
      accessorKey: "templateName",
      header: "Template",
      cell: ({ row }) => row.original.templateName ?? "Default tasks",
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => <PlanStatusBadge status={row.original.status} />,
    },
    {
      id: "progress",
      header: "Progress",
      cell: ({ row }) => {
        const r = row.original;
        const denom = Math.max(1, r.totalTasks - r.skippedTasks);
        const pct = Math.round((r.completedTasks / denom) * 100);
        return (
          <div className="flex items-center gap-2">
            <Progress
              className="w-32"
              value={pct}
              label={`${r.employeeFirstName ?? ""} plan progress`}
            />
            <span className="tabular-nums text-xs text-muted-foreground">
              {r.completedTasks}/{r.totalTasks}
            </span>
          </div>
        );
      },
    },
    {
      accessorKey: "startDate",
      header: "Started",
      cell: ({ row }) => formatDate(row.original.startDate),
    },
    {
      accessorKey: "completedAt",
      header: "Completed",
      cell: ({ row }) =>
        row.original.completedAt ? formatDate(row.original.completedAt) : "—",
    },
  ];

  return (
    <div className="enter-up space-y-4">
      <div>
        <h1
          tabIndex={-1}
          className="text-2xl font-semibold tracking-tight focus:outline-none"
        >
          Onboarding plans
        </h1>
        <p className="text-sm text-muted-foreground">
          Every plan, across statuses. Click an employee to open the plan.
        </p>
      </div>

      <DataTable
        columns={columns}
        data={rows}
        searchKey="employeeFirstName"
        searchPlaceholder="Search by employee…"
        caption="Onboarding plans with status and progress."
        columnLabels={{
          employee: "Employee",
          templateName: "Template",
          status: "Status",
          progress: "Progress",
          startDate: "Started",
          completedAt: "Completed",
        }}
        emptyState={{
          title: "No plans yet",
          description: "Start one from the active hires page.",
        }}
      />
    </div>
  );
}
