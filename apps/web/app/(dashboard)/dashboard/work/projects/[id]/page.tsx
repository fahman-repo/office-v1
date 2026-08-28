import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { sql } from "drizzle-orm";
import { ProjectDetailTabs } from "@/components/work/project-detail-tabs";
import { getCurrentUser } from "@/lib/session";
import { resolveCrudPermissions } from "@/lib/permissions/page-guards";
import {
  getProjectById,
  getCapacity,
  listProjectTasks,
  listTimeLogsForProject,
  listProjectSelectOptions,
  listEmployeeSelectOptions,
  listDepartmentSelectOptions,
} from "@/lib/work/work-queries";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const project = await getProjectById(id);
  return {
    title: project?.name ?? "Project",
    description: project?.description ?? "Project overview and tasks.",
  };
}

export default async function ProjectDetailPage({ params }: PageProps) {
  const actor = await getCurrentUser();
  if (!actor) throw new Error("Unauthenticated");
  const { id } = await params;
  const [project, projects, employees, departments] = await Promise.all([
    getProjectById(id),
    listProjectSelectOptions(),
    listEmployeeSelectOptions(),
    listDepartmentSelectOptions(),
  ]);
  if (!project) {
    notFound();
  }
  const [projectPerms, taskPerms, capacityPerms] = await Promise.all([
    resolveCrudPermissions(actor, "projects"),
    resolveCrudPermissions(actor, "tasks"),
    resolveCrudPermissions(actor, "capacity"),
  ]);
  if (!projectPerms.canView) {
    notFound();
  }

  const [tasks, timeLogs, capacity, employeesAll, activeEmployees] = await Promise.all([
    listProjectTasks(id),
    listTimeLogsForProject(id),
    capacityPerms.canView ? getCapacity() : Promise.resolve({ rows: [], summary: {
      totalStaff: 0,
      averageUtilizationPct: 0,
      optimalCount: 0,
      availableCount: 0,
      fullCount: 0,
      overloadedCount: 0,
      totalAllocatedHours: 0,
      totalLoggedHours: 0,
      byDepartment: [],
    } }),
    db
      .select({
        id: schema.employees.id,
        name: sql<string>`${schema.employees.firstName} || ' ' || ${schema.employees.lastName}`,
        email: schema.employees.email,
      })
      .from(schema.employees)
      .orderBy(schema.employees.firstName),
    db
      .select({
        id: schema.employees.id,
        name: sql<string>`${schema.employees.firstName} || ' ' || ${schema.employees.lastName}`,
        email: schema.employees.email,
      })
      .from(schema.employees)
      .where(eq(schema.employees.status, "active"))
      .orderBy(schema.employees.firstName),
  ]);

  void employees;
  const departmentOpts = departments.map((d) => ({ id: d.id, name: d.name }));

  return (
    <div className="enter-up space-y-4">
      <Link
        href="/dashboard/work/projects"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft aria-hidden="true" className="size-4" />
        All projects
      </Link>

      <ProjectDetailTabs
        project={project}
        tasks={tasks}
        timeLogs={timeLogs}
        capacity={capacity}
        departmentOptions={departmentOpts}
        managerOptions={activeEmployees}
        projectOptions={projects}
        assigneeOptions={employeesAll}
        canUpdate={projectPerms.canUpdate}
        canCreate={taskPerms.canCreate}
        canDelete={taskPerms.canDelete}
      />
    </div>
  );
}
