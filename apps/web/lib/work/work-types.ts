/**
 * Client-safe shared types for the Work Management module.
 *
 * This module intentionally avoids any imports from `@office/db` or any
 * other server-only module so that "use client" components can import it
 * without dragging the better-sqlite3 native binding into the client bundle.
 */

export type ProjectStatus =
  | "planning"
  | "active"
  | "on_hold"
  | "completed"
  | "cancelled";

export type ProjectPriority = "low" | "medium" | "high" | "urgent";

export type TaskStatus =
  | "backlog"
  | "planned"
  | "in_progress"
  | "in_review"
  | "done"
  | "blocked"
  | "cancelled";

export type TaskPriority = ProjectPriority;

export type CapacityStatus = "available" | "optimal" | "full" | "overloaded";

export type ProjectRow = {
  id: string;
  name: string;
  code: string;
  description: string | null;
  departmentId: string | null;
  departmentName: string | null;
  managerId: string | null;
  managerName: string | null;
  status: ProjectStatus | string;
  priority: ProjectPriority | string;
  startDate: Date | string | null;
  targetEndDate: Date | string | null;
  actualEndDate: Date | string | null;
  budget: number;
  currency: string;
  totalTasks: number;
  doneTasks: number;
  totalEstimatedHours: number;
  totalLoggedHours: number;
  progressPct: number;
  createdAt: Date | string;
  updatedAt: Date | string;
};

export type TaskRow = {
  id: string;
  projectId: string;
  projectName: string | null;
  projectCode: string | null;
  taskNumber: string;
  title: string;
  description: string | null;
  assigneeId: string | null;
  assigneeName: string | null;
  creatorId: string | null;
  status: TaskStatus | string;
  priority: TaskPriority | string;
  estimatedHours: number;
  loggedHours: number;
  startDate: Date | string | null;
  dueDate: Date | string | null;
  completedAt: Date | string | null;
  orderIndex: number;
  tags: string[] | null;
  createdAt: Date | string;
  updatedAt: Date | string;
};

export type TimeLogRow = {
  id: string;
  taskId: string;
  taskTitle: string;
  taskNumber: string;
  projectId: string;
  projectName: string | null;
  employeeId: string;
  employeeName: string;
  hours: number;
  workDate: Date | string;
  note: string | null;
  createdAt: Date | string;
};

export type CapacityRow = {
  employeeId: string;
  employeeName: string;
  employeeEmail: string;
  employeeNumber: string;
  departmentId: string | null;
  departmentName: string | null;
  roleName: string | null;
  status: string;
  activeTaskCount: number;
  allocatedHours: number;
  loggedHours: number;
  weeklyCapacityHours: number;
  utilizationPct: number;
  capacityStatus: CapacityStatus;
  activeTasks: Array<{
    id: string;
    title: string;
    projectId: string;
    projectName: string;
    projectCode: string;
    taskNumber?: string;
    status: string;
    priority: string;
    estimatedHours: number;
    loggedHours: number;
    dueDate: Date | string | null;
  }>;
};

export type CapacitySummary = {
  totalStaff: number;
  averageUtilizationPct: number;
  optimalCount: number;
  availableCount: number;
  fullCount: number;
  overloadedCount: number;
  totalAllocatedHours: number;
  totalLoggedHours: number;
  byDepartment: Array<{
    departmentId: string | null;
    departmentName: string;
    headcount: number;
    averageUtilizationPct: number;
    totalAllocatedHours: number;
    totalLoggedHours: number;
    overloadedCount: number;
  }>;
};

export type CapacityResponse = {
  rows: CapacityRow[];
  summary: CapacitySummary;
};

export const WEEKLY_CAPACITY_HOURS = 40;
