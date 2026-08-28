import "server-only";
import { db, schema } from "@/lib/db";
import { eq, sql, and, desc, inArray, gte, lte } from "drizzle-orm";
import {
  type CapacityResponse,
  type CapacityRow,
  type CapacitySummary,
  type ProjectRow,
  type TaskRow,
  type TimeLogRow,
  WEEKLY_CAPACITY_HOURS,
} from "./work-types";
import { classifyUtilization } from "./work-labels";

const ACTIVE_TASK_STATUSES = ["planned", "in_progress", "in_review"] as const;

export async function listProjects(): Promise<ProjectRow[]> {
  const rows = await db
    .select({
      id: schema.projects.id,
      name: schema.projects.name,
      code: schema.projects.code,
      description: schema.projects.description,
      departmentId: schema.projects.departmentId,
      departmentName: schema.departments.name,
      managerId: schema.projects.managerId,
      managerName: sql<string | null>`(SELECT e2.first_name || ' ' || e2.last_name FROM employees e2 WHERE e2.id = ${schema.projects.managerId})`,
      status: schema.projects.status,
      priority: schema.projects.priority,
      startDate: schema.projects.startDate,
      targetEndDate: schema.projects.targetEndDate,
      actualEndDate: schema.projects.actualEndDate,
      budget: schema.projects.budget,
      currency: schema.projects.currency,
      totalTasks: sql<number>`(SELECT COUNT(*) FROM tasks WHERE tasks.project_id = ${schema.projects.id})`,
      doneTasks: sql<number>`(SELECT COUNT(*) FROM tasks WHERE tasks.project_id = ${schema.projects.id} AND tasks.status = 'done')`,
      totalEstimatedHours: sql<number>`COALESCE((SELECT SUM(estimated_hours) FROM tasks WHERE tasks.project_id = ${schema.projects.id}), 0)`,
      totalLoggedHours: sql<number>`COALESCE((SELECT SUM(logged_hours) FROM tasks WHERE tasks.project_id = ${schema.projects.id}), 0)`,
      createdAt: schema.projects.createdAt,
      updatedAt: schema.projects.updatedAt,
    })
    .from(schema.projects)
    .leftJoin(
      schema.departments,
      eq(schema.departments.id, schema.projects.departmentId),
    )
    .orderBy(desc(schema.projects.createdAt));

  return rows.map((r) => ({
    ...r,
    progressPct:
      r.totalTasks && r.totalTasks > 0
        ? Math.round((r.doneTasks / r.totalTasks) * 100)
        : 0,
  }));
}

export async function getProjectById(id: string): Promise<ProjectRow | null> {
  const [row] = await db
    .select({
      id: schema.projects.id,
      name: schema.projects.name,
      code: schema.projects.code,
      description: schema.projects.description,
      departmentId: schema.projects.departmentId,
      departmentName: schema.departments.name,
      managerId: schema.projects.managerId,
      managerName: sql<string | null>`(SELECT e2.first_name || ' ' || e2.last_name FROM employees e2 WHERE e2.id = ${schema.projects.managerId})`,
      status: schema.projects.status,
      priority: schema.projects.priority,
      startDate: schema.projects.startDate,
      targetEndDate: schema.projects.targetEndDate,
      actualEndDate: schema.projects.actualEndDate,
      budget: schema.projects.budget,
      currency: schema.projects.currency,
      totalTasks: sql<number>`(SELECT COUNT(*) FROM tasks WHERE tasks.project_id = ${schema.projects.id})`,
      doneTasks: sql<number>`(SELECT COUNT(*) FROM tasks WHERE tasks.project_id = ${schema.projects.id} AND tasks.status = 'done')`,
      totalEstimatedHours: sql<number>`COALESCE((SELECT SUM(estimated_hours) FROM tasks WHERE tasks.project_id = ${schema.projects.id}), 0)`,
      totalLoggedHours: sql<number>`COALESCE((SELECT SUM(logged_hours) FROM tasks WHERE tasks.project_id = ${schema.projects.id}), 0)`,
      createdAt: schema.projects.createdAt,
      updatedAt: schema.projects.updatedAt,
    })
    .from(schema.projects)
    .leftJoin(
      schema.departments,
      eq(schema.departments.id, schema.projects.departmentId),
    )
    .where(eq(schema.projects.id, id))
    .limit(1);
  if (!row) return null;
  return {
    ...row,
    progressPct:
      row.totalTasks && row.totalTasks > 0
        ? Math.round((row.doneTasks / row.totalTasks) * 100)
        : 0,
  };
}

export type TaskFilter = {
  projectId?: string;
  assigneeId?: string;
  status?: string;
  priority?: string;
};

export async function listTasks(filter: TaskFilter = {}): Promise<TaskRow[]> {
  const conds = [] as ReturnType<typeof eq>[];
  if (filter.projectId) conds.push(eq(schema.tasks.projectId, filter.projectId));
  if (filter.assigneeId) conds.push(eq(schema.tasks.assigneeId, filter.assigneeId));
  if (filter.status) {
    conds.push(eq(schema.tasks.status, filter.status as never));
  }
  if (filter.priority) {
    conds.push(eq(schema.tasks.priority, filter.priority as never));
  }

  const rows = await db
    .select({
      id: schema.tasks.id,
      projectId: schema.tasks.projectId,
      projectName: schema.projects.name,
      projectCode: schema.projects.code,
      taskNumber: schema.tasks.taskNumber,
      title: schema.tasks.title,
      description: schema.tasks.description,
      assigneeId: schema.tasks.assigneeId,
      assigneeName: sql<string | null>`(SELECT e2.first_name || ' ' || e2.last_name FROM employees e2 WHERE e2.id = ${schema.tasks.assigneeId})`,
      creatorId: schema.tasks.creatorId,
      status: schema.tasks.status,
      priority: schema.tasks.priority,
      estimatedHours: schema.tasks.estimatedHours,
      loggedHours: schema.tasks.loggedHours,
      startDate: schema.tasks.startDate,
      dueDate: schema.tasks.dueDate,
      completedAt: schema.tasks.completedAt,
      orderIndex: schema.tasks.orderIndex,
      tags: schema.tasks.tags,
      createdAt: schema.tasks.createdAt,
      updatedAt: schema.tasks.updatedAt,
    })
    .from(schema.tasks)
    .leftJoin(
      schema.projects,
      eq(schema.projects.id, schema.tasks.projectId),
    )
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(schema.tasks.createdAt));

  return rows;
}

export async function listProjectTasks(projectId: string): Promise<TaskRow[]> {
  return listTasks({ projectId });
}

export async function listTimeLogsForProject(
  projectId: string,
): Promise<TimeLogRow[]> {
  return listTimeLogs({ projectId });
}

export async function listTimeLogsForTask(
  taskId: string,
): Promise<TimeLogRow[]> {
  return listTimeLogs({ taskId });
}

export type TimeLogFilter = { projectId?: string; taskId?: string };

async function listTimeLogs(filter: TimeLogFilter = {}): Promise<TimeLogRow[]> {
  const conds = [] as ReturnType<typeof eq>[];
  if (filter.projectId) {
    conds.push(eq(schema.tasks.projectId, filter.projectId));
  }
  if (filter.taskId) {
    conds.push(eq(schema.taskTimeLogs.taskId, filter.taskId));
  }
  return db
    .select({
      id: schema.taskTimeLogs.id,
      taskId: schema.taskTimeLogs.taskId,
      taskTitle: schema.tasks.title,
      taskNumber: schema.tasks.taskNumber,
      projectId: schema.tasks.projectId,
      projectName: schema.projects.name,
      employeeId: schema.taskTimeLogs.employeeId,
      employeeName: sql<string>`(SELECT e2.first_name || ' ' || e2.last_name FROM employees e2 WHERE e2.id = ${schema.taskTimeLogs.employeeId})`,
      hours: schema.taskTimeLogs.hours,
      workDate: schema.taskTimeLogs.workDate,
      note: schema.taskTimeLogs.note,
      createdAt: schema.taskTimeLogs.createdAt,
    })
    .from(schema.taskTimeLogs)
    .innerJoin(schema.tasks, eq(schema.tasks.id, schema.taskTimeLogs.taskId))
    .leftJoin(
      schema.projects,
      eq(schema.projects.id, schema.tasks.projectId),
    )
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(schema.taskTimeLogs.workDate));
}

export async function getCapacity(): Promise<CapacityResponse> {
  const activeStatuses = ACTIVE_TASK_STATUSES as readonly string[];
  const tasksJoined = db
    .select({
      id: schema.tasks.id,
      title: schema.tasks.title,
      taskNumber: schema.tasks.taskNumber,
      projectId: schema.tasks.projectId,
      projectName: schema.projects.name,
      projectCode: schema.projects.code,
      status: schema.tasks.status,
      priority: schema.tasks.priority,
      estimatedHours: schema.tasks.estimatedHours,
      loggedHours: schema.tasks.loggedHours,
      dueDate: schema.tasks.dueDate,
      assigneeId: schema.tasks.assigneeId,
    })
    .from(schema.tasks)
    .leftJoin(
      schema.projects,
      eq(schema.projects.id, schema.tasks.projectId),
    )
    .where(inArray(schema.tasks.status, activeStatuses as never))
    .all();

  const employees = await db
    .select({
      id: schema.employees.id,
      firstName: schema.employees.firstName,
      lastName: schema.employees.lastName,
      email: schema.employees.email,
      employeeNumber: schema.employees.employeeNumber,
      status: schema.employees.status,
      departmentId: schema.employees.departmentId,
      departmentName: schema.departments.name,
      roleName: schema.roles.name,
    })
    .from(schema.employees)
    .leftJoin(
      schema.departments,
      eq(schema.departments.id, schema.employees.departmentId),
    )
    .leftJoin(schema.roles, eq(schema.roles.id, schema.employees.roleId))
    .where(inArray(schema.employees.status, ["active", "on_leave"] as const))
    .orderBy(schema.employees.firstName);

  const tasksByEmployee = new Map<string, typeof tasksJoined>();
  for (const t of tasksJoined) {
    if (!t.assigneeId) continue;
    const arr = tasksByEmployee.get(t.assigneeId) ?? [];
    arr.push(t);
    tasksByEmployee.set(t.assigneeId, arr);
  }

  const rows: CapacityRow[] = employees.map((e) => {
    const tasks = tasksByEmployee.get(e.id) ?? [];
    const allocated = tasks.reduce((acc, t) => acc + (t.estimatedHours ?? 0), 0);
    const logged = tasks.reduce((acc, t) => acc + (t.loggedHours ?? 0), 0);
    const utilization =
      WEEKLY_CAPACITY_HOURS > 0
        ? Math.round((allocated / WEEKLY_CAPACITY_HOURS) * 100)
        : 0;
    return {
      employeeId: e.id,
      employeeName: `${e.firstName} ${e.lastName}`,
      employeeEmail: e.email,
      employeeNumber: e.employeeNumber,
      departmentId: e.departmentId,
      departmentName: e.departmentName ?? "Unassigned",
      roleName: e.roleName,
      status: e.status,
      activeTaskCount: tasks.length,
      allocatedHours: allocated,
      loggedHours: logged,
      weeklyCapacityHours: WEEKLY_CAPACITY_HOURS,
      utilizationPct: utilization,
      capacityStatus: classifyUtilization(utilization),
      activeTasks: tasks.map((t) => ({
        id: t.id,
        title: t.title,
        taskNumber: t.taskNumber,
        projectId: t.projectId,
        projectName: t.projectName ?? "—",
        projectCode: t.projectCode ?? "—",
        status: t.status,
        priority: t.priority,
        estimatedHours: t.estimatedHours,
        loggedHours: t.loggedHours,
        dueDate: t.dueDate,
      })),
    };
  });

  const byDepartmentMap = new Map<
    string,
    {
      departmentName: string;
      headcount: number;
      utilizationSum: number;
      allocated: number;
      logged: number;
      overloaded: number;
    }
  >();
  for (const r of rows) {
    const key = r.departmentId ?? "__none__";
    const existing =
      byDepartmentMap.get(key) ??
      {
        departmentName: r.departmentName ?? "Unassigned",
        headcount: 0,
        utilizationSum: 0,
        allocated: 0,
        logged: 0,
        overloaded: 0,
      };
    existing.headcount += 1;
    existing.utilizationSum += r.utilizationPct;
    existing.allocated += r.allocatedHours;
    existing.logged += r.loggedHours;
    if (r.capacityStatus === "overloaded") existing.overloaded += 1;
    byDepartmentMap.set(key, existing);
  }
  const byDepartment = Array.from(byDepartmentMap.entries()).map(
    ([departmentId, v]) => ({
      departmentId: departmentId === "__none__" ? null : departmentId,
      departmentName: v.departmentName,
      headcount: v.headcount,
      averageUtilizationPct:
        v.headcount > 0 ? Math.round(v.utilizationSum / v.headcount) : 0,
      totalAllocatedHours: v.allocated,
      totalLoggedHours: v.logged,
      overloadedCount: v.overloaded,
    }),
  );
  byDepartment.sort((a, b) => b.averageUtilizationPct - a.averageUtilizationPct);

  const summary: CapacitySummary = {
    totalStaff: rows.length,
    averageUtilizationPct:
      rows.length > 0
        ? Math.round(
            rows.reduce((a, b) => a + b.utilizationPct, 0) / rows.length,
          )
        : 0,
    optimalCount: rows.filter((r) => r.capacityStatus === "optimal").length,
    availableCount: rows.filter((r) => r.capacityStatus === "available").length,
    fullCount: rows.filter((r) => r.capacityStatus === "full").length,
    overloadedCount: rows.filter((r) => r.capacityStatus === "overloaded").length,
    totalAllocatedHours: rows.reduce((a, b) => a + b.allocatedHours, 0),
    totalLoggedHours: rows.reduce((a, b) => a + b.loggedHours, 0),
    byDepartment,
  };

  return { rows, summary };
}

export async function listProjectSelectOptions() {
  return db
    .select({
      id: schema.projects.id,
      name: schema.projects.name,
      code: schema.projects.code,
    })
    .from(schema.projects)
    .orderBy(schema.projects.name);
}

export async function listEmployeeSelectOptions() {
  return db
    .select({
      id: schema.employees.id,
      name: sql<string>`${schema.employees.firstName} || ' ' || ${schema.employees.lastName}`,
      email: schema.employees.email,
    })
    .from(schema.employees)
    .orderBy(schema.employees.firstName);
}

export async function listDepartmentSelectOptions() {
  return db
    .select({ id: schema.departments.id, name: schema.departments.name })
    .from(schema.departments)
    .orderBy(schema.departments.name);
}

export async function listTasksDueSoon(withinDays: number) {
  const now = new Date();
  const cutoff = new Date(now.getTime() + withinDays * 24 * 60 * 60 * 1000);
  return db
    .select({ id: schema.tasks.id, dueDate: schema.tasks.dueDate })
    .from(schema.tasks)
    .where(
      and(
        gte(schema.tasks.dueDate, now),
        lte(schema.tasks.dueDate, cutoff),
        inArray(schema.tasks.status, [...ACTIVE_TASK_STATUSES] as never),
      ),
    );
}
