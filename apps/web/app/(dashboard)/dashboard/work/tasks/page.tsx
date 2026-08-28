import type { Metadata } from "next";
import { Plus, KanbanSquare, ListChecks, Clock, AlertTriangle, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { StatCard } from "@/components/dashboard/stat-card";
import { Button } from "@/components/ui/button";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { TaskForm } from "@/components/work/task-form";
import { TaskKanbanBoard } from "@/components/work/task-kanban-board";
import { TasksDataTable } from "@/components/work/tasks-data-table";
import { resolveCrudPermissions } from "@/lib/permissions/page-guards";
import { getCurrentUser } from "@/lib/session";
import { listTasks } from "@/lib/work/work-queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Task Board",
  description:
    "Cross-project task board. Plan, do, review, and ship work without leaving the dashboard.",
};

type PageProps = { searchParams: Promise<{ projectId?: string; new?: string }> };

export default async function TaskBoardPage({ searchParams }: PageProps) {
  const actor = await getCurrentUser();
  if (!actor) throw new Error("Unauthenticated");
  const sp = await searchParams;
  const perms = await resolveCrudPermissions(actor, "tasks");
  const [tasks, projects, employees] = await Promise.all([
    listTasks(),
    db
      .select({
        id: schema.projects.id,
        name: schema.projects.name,
        code: schema.projects.code,
      })
      .from(schema.projects)
      .orderBy(schema.projects.name),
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
      planned: sql<number>`SUM(CASE WHEN status = 'planned' THEN 1 ELSE 0 END)`,
      inProgress: sql<number>`SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END)`,
      inReview: sql<number>`SUM(CASE WHEN status = 'in_review' THEN 1 ELSE 0 END)`,
      done: sql<number>`SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END)`,
      blocked: sql<number>`SUM(CASE WHEN status = 'blocked' THEN 1 ELSE 0 END)`,
      overdue: sql<number>`SUM(CASE WHEN due_date IS NOT NULL AND due_date < ${Math.floor(Date.now() / 1000)} AND status NOT IN ('done','cancelled') THEN 1 ELSE 0 END)`,
    })
    .from(schema.tasks);

  const counts = totals ?? {
    total: 0,
    planned: 0,
    inProgress: 0,
    inReview: 0,
    done: 0,
    blocked: 0,
    overdue: 0,
  };

  return (
    <div className="enter-up space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1
            tabIndex={-1}
            className="text-2xl font-semibold tracking-tight focus:outline-none"
          >
            Task Board
          </h1>
          <p className="text-sm text-muted-foreground">
            Cross-project task board. Plan, do, review, and ship work without leaving the dashboard.
          </p>
        </div>
        {perms.canCreate && (
          <Sheet>
            <SheetTrigger asChild>
              <Button>
                <Plus aria-hidden="true" className="size-4" />
                New task
              </Button>
            </SheetTrigger>
            <SheetContent className="w-full sm:max-w-xl overflow-y-auto">
              <SheetHeader>
                <SheetTitle>New task</SheetTitle>
                <SheetDescription>
                  Capture a piece of work, assign an owner, and set a due date. You can log time once it&apos;s created.
                </SheetDescription>
              </SheetHeader>
              <div className="mt-4">
                <TaskForm
                  projectOptions={projects}
                  assigneeOptions={employees}
                  defaultProjectId={sp.projectId}
                />
              </div>
            </SheetContent>
          </Sheet>
        )}
      </div>

      <div className="stagger grid gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total tasks"
          value={String(counts.total ?? 0)}
          description="Across all projects"
          icon={ListChecks}
        />
        <StatCard
          title="In progress"
          value={String(counts.inProgress ?? 0)}
          description="Active right now"
          icon={Clock}
        />
        <StatCard
          title="Done"
          value={String(counts.done ?? 0)}
          description="Shipped"
          icon={CheckCircle2}
        />
        <StatCard
          title="Overdue"
          value={String(counts.overdue ?? 0)}
          description="Past their due date"
          icon={AlertTriangle}
        />
      </div>

      <Tabs defaultValue="board" className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <TabsList>
            <TabsTrigger value="board">
              <KanbanSquare aria-hidden="true" className="size-4" />
              Kanban board
            </TabsTrigger>
            <TabsTrigger value="list">
              <ListChecks aria-hidden="true" className="size-4" />
              Table list
            </TabsTrigger>
          </TabsList>
          {sp.projectId && (
            <Link
              href={`/dashboard/work/projects/${sp.projectId}`}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              View project →
            </Link>
          )}
        </div>
        <TabsContent value="board" className="mt-0">
          <TaskKanbanBoard
            tasks={tasks}
            canUpdate={perms.canUpdate}
            canCreate={perms.canCreate}
            newTaskHref={
              perms.canCreate ? "/dashboard/work/tasks?new=1" : undefined
            }
          />
        </TabsContent>
        <TabsContent value="list" className="mt-0">
          <TasksDataTable
            rows={tasks}
            canUpdate={perms.canUpdate}
            canDelete={perms.canDelete}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
