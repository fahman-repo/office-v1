"use client";

import * as React from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ProjectForm } from "@/components/work/project-form";
import { TaskForm } from "@/components/work/task-form";
import { TaskKanbanBoard } from "@/components/work/task-kanban-board";
import { TasksDataTable } from "@/components/work/tasks-data-table";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Plus, Pencil } from "lucide-react";
import { formatDate, formatCurrency } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  PROJECT_STATUS_LABEL,
  PROJECT_STATUS_VARIANT,
  PRIORITY_LABEL,
  PRIORITY_VARIANT,
} from "@/lib/work/work-labels";
import type {
  ProjectRow,
  TaskRow,
  TimeLogRow,
  CapacityResponse,
} from "@/lib/work/work-types";

type DepartmentOption = { id: string; name: string };
type EmployeeOption = { id: string; name: string; email: string };
type ProjectOption = { id: string; name: string; code: string };

type ProjectDetailTabsProps = {
  project: ProjectRow;
  tasks: TaskRow[];
  timeLogs: TimeLogRow[];
  capacity: CapacityResponse;
  departmentOptions: DepartmentOption[];
  managerOptions: EmployeeOption[];
  projectOptions: ProjectOption[];
  assigneeOptions: EmployeeOption[];
  canUpdate: boolean;
  canCreate: boolean;
  canDelete: boolean;
};

export function ProjectDetailTabs({
  project,
  tasks,
  timeLogs,
  capacity,
  departmentOptions,
  managerOptions,
  projectOptions,
  assigneeOptions,
  canUpdate,
  canCreate,
  canDelete,
}: ProjectDetailTabsProps) {
  const projectCapacity = React.useMemo(() => {
    const ids = new Set(tasks.map((t) => t.assigneeId).filter(Boolean) as string[]);
    return capacity.rows.filter((r) => ids.has(r.employeeId));
  }, [tasks, capacity.rows]);

  return (
    <div className="space-y-4">
      <section className="rounded-lg border bg-card p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold">{project.name}</h2>
              <Badge
                variant={PROJECT_STATUS_VARIANT[project.status] ?? "secondary"}
                className="capitalize"
              >
                {PROJECT_STATUS_LABEL[project.status] ?? project.status}
              </Badge>
              <Badge
                variant={PRIORITY_VARIANT[project.priority] ?? "secondary"}
                className="capitalize"
              >
                {PRIORITY_LABEL[project.priority] ?? project.priority}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {project.code} · {project.departmentName ?? "No department"} · {project.managerName ?? "Unassigned manager"}
            </p>
            {project.description && (
              <p className="max-w-3xl text-sm">{project.description}</p>
            )}
          </div>
          {canUpdate && (
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="outline" size="sm">
                  <Pencil aria-hidden="true" className="size-4" />
                  Edit project
                </Button>
              </SheetTrigger>
              <SheetContent className="w-full sm:max-w-xl overflow-y-auto">
                <SheetHeader>
                  <SheetTitle>Edit project</SheetTitle>
                  <SheetDescription>
                    Update project metadata, status, or schedule.
                  </SheetDescription>
                </SheetHeader>
                <div className="mt-4">
                  <ProjectForm
                    mode="edit"
                    departmentOptions={departmentOptions}
                    managerOptions={managerOptions}
                    defaults={{
                      name: project.name,
                      code: project.code,
                      description: project.description,
                      departmentId: project.departmentId,
                      managerId: project.managerId,
                      status: project.status as never,
                      priority: project.priority as never,
                      startDate:
                        project.startDate instanceof Date
                          ? project.startDate.toISOString().slice(0, 10)
                          : (project.startDate ?? null),
                      targetEndDate:
                        project.targetEndDate instanceof Date
                          ? project.targetEndDate.toISOString().slice(0, 10)
                          : (project.targetEndDate ?? null),
                      budget: project.budget,
                      currency: project.currency,
                    }}
                  />
                </div>
              </SheetContent>
            </Sheet>
          )}
        </div>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2 md:grid-cols-4">
          <Meta label="Start" value={project.startDate ? formatDate(project.startDate) : "—"} />
          <Meta label="Target end" value={project.targetEndDate ? formatDate(project.targetEndDate) : "—"} />
          <Meta label="Actual end" value={project.actualEndDate ? formatDate(project.actualEndDate) : "—"} />
          <Meta
            label="Budget"
            value={formatCurrency(project.budget, project.currency)}
          />
          <Meta label="Total tasks" value={String(project.totalTasks)} />
          <Meta label="Done tasks" value={String(project.doneTasks)} />
          <Meta
            label="Hours (logged / estimated)"
            value={`${project.totalLoggedHours} / ${project.totalEstimatedHours}h`}
          />
          <div className="space-y-1.5">
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">
              Progress
            </dt>
            <dd className="flex items-center gap-2">
              <Progress
                value={project.progressPct}
                aria-label={`Progress ${project.progressPct}%`}
                className="flex-1"
              />
              <span className="w-12 text-right text-sm font-medium">
                {project.progressPct}%
              </span>
            </dd>
          </div>
        </dl>
      </section>

      <Tabs defaultValue="board">
        <TabsList>
          <TabsTrigger value="board">Kanban board</TabsTrigger>
          <TabsTrigger value="list">Task list</TabsTrigger>
          <TabsTrigger value="team">Team capacity</TabsTrigger>
          <TabsTrigger value="logs">Time logs</TabsTrigger>
        </TabsList>
        <TabsContent value="board" className="mt-4">
          <TaskKanbanBoard
            tasks={tasks}
            canUpdate={canUpdate}
            canCreate={canCreate}
            newTaskHref={
              canCreate
                ? `/dashboard/work/tasks?projectId=${project.id}&new=1`
                : undefined
            }
            emptyMessage="No tasks in this column yet."
          />
        </TabsContent>
        <TabsContent value="list" className="mt-4 space-y-3">
          {canCreate && (
            <div className="flex justify-end">
              <Sheet>
                <SheetTrigger asChild>
                  <Button>
                    <Plus aria-hidden="true" className="size-4" />
                    New task
                  </Button>
                </SheetTrigger>
                <SheetContent className="w-full sm:max-w-xl overflow-y-auto">
                  <SheetHeader>
                    <SheetTitle>New task in {project.name}</SheetTitle>
                    <SheetDescription>
                      Tasks are scoped to this project; assign an owner and a due date.
                    </SheetDescription>
                  </SheetHeader>
                  <div className="mt-4">
                    <TaskForm
                      projectOptions={projectOptions}
                      assigneeOptions={assigneeOptions}
                      defaultProjectId={project.id}
                    />
                  </div>
                </SheetContent>
              </Sheet>
            </div>
          )}
          <TasksDataTable rows={tasks} canUpdate={canUpdate} canDelete={canDelete} />
        </TabsContent>
        <TabsContent value="team" className="mt-4">
          {projectCapacity.length === 0 ? (
            <p className="rounded-md border border-dashed p-6 text-sm text-muted-foreground">
              No team members assigned to active tasks in this project yet.
            </p>
          ) : (
            <ul className="grid gap-3 md:grid-cols-2">
              {projectCapacity.map((r) => (
                <li
                  key={r.employeeId}
                  className="rounded-lg border bg-card p-4"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">{r.employeeName}</p>
                      <p className="text-xs text-muted-foreground">
                        {r.roleName ?? "—"} · {r.departmentName ?? "Unassigned"}
                      </p>
                    </div>
                    <Badge
                      variant={
                        r.utilizationPct < 40
                          ? "outline"
                          : r.utilizationPct <= 90
                            ? "success"
                            : r.utilizationPct <= 100
                              ? "warning"
                              : "destructive"
                      }
                    >
                      {r.utilizationPct}% utilized
                    </Badge>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {r.activeTaskCount} active · {r.allocatedHours}h allocated · {r.loggedHours}h logged
                  </p>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>
        <TabsContent value="logs" className="mt-4">
          {timeLogs.length === 0 ? (
            <p className="rounded-md border border-dashed p-6 text-sm text-muted-foreground">
              No time logged yet.
            </p>
          ) : (
            <ul className="divide-y rounded-lg border">
              {timeLogs.map((l) => (
                <li key={l.id} className="flex flex-col gap-1 p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-medium">
                      {l.taskTitle}{" "}
                      <span className="text-xs text-muted-foreground">
                        ({l.taskNumber})
                      </span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {l.employeeName} · {l.workDate instanceof Date
                        ? formatDate(l.workDate)
                        : formatDate(l.workDate)}
                      {l.note ? ` · ${l.note}` : ""}
                    </p>
                  </div>
                  <span className="font-medium">{l.hours}h</span>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1.5">
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd className="text-sm font-medium">{value}</dd>
    </div>
  );
}
