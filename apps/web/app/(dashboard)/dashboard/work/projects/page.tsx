import type { Metadata } from "next";
import { Plus, FolderKanban, Activity, ClipboardList, CheckCircle2 } from "lucide-react";
import { db, schema } from "@/lib/db";
import { eq, sql } from "drizzle-orm";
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
import { ProjectForm } from "@/components/work/project-form";
import { ProjectsDataTable } from "@/components/work/projects-data-table";
import { resolveCrudPermissions } from "@/lib/permissions/page-guards";
import { getCurrentUser } from "@/lib/session";
import { listProjects } from "@/lib/work/work-queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Projects",
  description:
    "Plan and track projects end-to-end. Status, priority, budget, and team progress.",
};

export default async function ProjectsPage() {
  const actor = await getCurrentUser();
  if (!actor) throw new Error("Unauthenticated");
  const perms = await resolveCrudPermissions(actor, "projects");
  const [rows, departments, employees] = await Promise.all([
    listProjects(),
    db
      .select({ id: schema.departments.id, name: schema.departments.name })
      .from(schema.departments)
      .orderBy(schema.departments.name),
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

  const [totals] = await db
    .select({
      total: sql<number>`COUNT(*)`,
      planning: sql<number>`SUM(CASE WHEN status = 'planning' THEN 1 ELSE 0 END)`,
      active: sql<number>`SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END)`,
      completed: sql<number>`SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END)`,
    })
    .from(schema.projects);

  const counts = totals ?? { total: 0, planning: 0, active: 0, completed: 0 };

  return (
    <div className="enter-up space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1
            tabIndex={-1}
            className="text-2xl font-semibold tracking-tight focus:outline-none"
          >
            Projects
          </h1>
          <p className="text-sm text-muted-foreground">
            Plan and track projects end-to-end. Status, priority, budget, and team progress.
          </p>
        </div>
        {perms.canCreate && (
          <Sheet>
            <SheetTrigger asChild>
              <Button>
                <Plus aria-hidden="true" className="size-4" />
                New project
              </Button>
            </SheetTrigger>
            <SheetContent className="w-full sm:max-w-xl overflow-y-auto">
              <SheetHeader>
                <SheetTitle>New project</SheetTitle>
                <SheetDescription>
                  Group tasks under a project so you can track progress, budget, and team capacity together.
                </SheetDescription>
              </SheetHeader>
              <div className="mt-4">
                <ProjectForm
                  departmentOptions={departments}
                  managerOptions={employees}
                />
              </div>
            </SheetContent>
          </Sheet>
        )}
      </div>

      <div className="stagger grid gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total projects"
          value={String(counts.total ?? 0)}
          description="Across all statuses"
          icon={FolderKanban}
        />
        <StatCard
          title="Active"
          value={String(counts.active ?? 0)}
          description="Currently in progress"
          icon={Activity}
        />
        <StatCard
          title="In planning"
          value={String(counts.planning ?? 0)}
          description="Not yet started"
          icon={ClipboardList}
        />
        <StatCard
          title="Completed"
          value={String(counts.completed ?? 0)}
          description="Wrapped up"
          icon={CheckCircle2}
        />
      </div>

      <ProjectsDataTable rows={rows} canDelete={perms.canDelete} />
    </div>
  );
}
