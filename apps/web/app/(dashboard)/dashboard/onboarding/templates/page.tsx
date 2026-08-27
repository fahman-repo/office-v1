import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { Plus } from "lucide-react";
import { db, schema } from "@/lib/db";
import { DataTable } from "@/components/data-table/data-table";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import type { ColumnDef } from "@tanstack/react-table";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Onboarding templates",
  description: "Reusable onboarding plan templates.",
};

type Row = {
  id: string;
  name: string;
  description: string | null;
  departmentId: string | null;
  departmentName: string | null;
  estimatedDays: number | null;
  createdAt: Date;
  taskCount: number;
  planCount: number;
};

export default async function TemplatesListPage() {
  const rows = await db
    .select({
      id: schema.onboardingTemplates.id,
      name: schema.onboardingTemplates.name,
      description: schema.onboardingTemplates.description,
      departmentId: schema.onboardingTemplates.departmentId,
      departmentName: schema.departments.name,
      estimatedDays: schema.onboardingTemplates.estimatedDays,
      createdAt: schema.onboardingTemplates.createdAt,
      taskCount: sql<number>`(SELECT COUNT(*) FROM onboarding_template_tasks t WHERE t.template_id = ${schema.onboardingTemplates.id})`,
      planCount: sql<number>`(SELECT COUNT(*) FROM onboarding_plans p WHERE p.template_id = ${schema.onboardingTemplates.id})`,
    })
    .from(schema.onboardingTemplates)
    .leftJoin(
      schema.departments,
      eq(schema.departments.id, schema.onboardingTemplates.departmentId),
    )
    .orderBy(desc(schema.onboardingTemplates.createdAt));

  const columns: ColumnDef<Row>[] = [
    {
      accessorKey: "name",
      header: "Name",
      cell: ({ row }) => (
        <Link
          href={`/dashboard/onboarding/templates/${row.original.id}`}
          className="font-medium hover:underline"
        >
          {row.original.name}
        </Link>
      ),
    },
    {
      accessorKey: "departmentName",
      header: "Department",
      cell: ({ row }) => row.original.departmentName ?? "Any",
    },
    {
      accessorKey: "taskCount",
      header: "Tasks",
      cell: ({ row }) => (
        <span className="tabular-nums">{row.original.taskCount}</span>
      ),
    },
    {
      accessorKey: "planCount",
      header: "Times used",
      cell: ({ row }) => (
        <span className="tabular-nums">{row.original.planCount}</span>
      ),
    },
    {
      accessorKey: "estimatedDays",
      header: "ETA",
      cell: ({ row }) =>
        row.original.estimatedDays != null
          ? `${row.original.estimatedDays} days`
          : "—",
    },
    {
      accessorKey: "createdAt",
      header: "Created",
      cell: ({ row }) => formatDate(row.original.createdAt),
    },
  ];

  return (
    <div className="enter-up space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1
            tabIndex={-1}
            className="text-2xl font-semibold tracking-tight focus:outline-none"
          >
            Onboarding templates
          </h1>
          <p className="text-sm text-muted-foreground">
            Define the tasks and training sessions a new hire should complete.
          </p>
        </div>
        <Button asChild>
          <Link href="/dashboard/onboarding/templates/new">
            <Plus aria-hidden="true" className="size-4" />
            New template
          </Link>
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={rows}
        searchKey="name"
        searchPlaceholder="Search templates…"
        caption="Reusable onboarding templates."
        columnLabels={{
          name: "Name",
          departmentName: "Department",
          taskCount: "Tasks",
          planCount: "Times used",
          estimatedDays: "ETA",
          createdAt: "Created",
        }}
        emptyState={{
          title: "No templates yet",
          description: "Create your first template to standardize onboarding.",
        }}
      />
    </div>
  );
}
