/**
 * Client-safe labels and helpers for the Work Management module.
 *
 * This module intentionally avoids any imports from `@office/db` so that
 * "use client" components can import it without dragging the better-sqlite3
 * native binding into the client bundle.
 */

import type { BadgeProps } from "@/components/ui/badge";
import {
  type CapacityStatus,
  type ProjectPriority,
  type ProjectStatus,
  type TaskPriority,
  type TaskStatus,
} from "./work-types";

export const PROJECT_STATUSES: ProjectStatus[] = [
  "planning",
  "active",
  "on_hold",
  "completed",
  "cancelled",
];

export const PROJECT_PRIORITIES: ProjectPriority[] = [
  "low",
  "medium",
  "high",
  "urgent",
];

export const TASK_PRIORITIES: TaskPriority[] = [
  "low",
  "medium",
  "high",
  "urgent",
];

export const PROJECT_STATUS_LABEL: Record<string, string> = {
  planning: "Planning",
  active: "Active",
  on_hold: "On hold",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const PROJECT_STATUS_VARIANT: Record<string, BadgeProps["variant"]> = {
  planning: "info",
  active: "success",
  on_hold: "warning",
  completed: "secondary",
  cancelled: "destructive",
};

export const TASK_STATUSES: TaskStatus[] = [
  "backlog",
  "planned",
  "in_progress",
  "in_review",
  "done",
  "blocked",
  "cancelled",
];

export const TASK_STATUS_LABEL: Record<string, string> = {
  backlog: "Backlog",
  planned: "Planned",
  in_progress: "In progress",
  in_review: "In review",
  done: "Done",
  blocked: "Blocked",
  cancelled: "Cancelled",
};

export const TASK_STATUS_VARIANT: Record<string, BadgeProps["variant"]> = {
  backlog: "outline",
  planned: "info",
  in_progress: "success",
  in_review: "warning",
  done: "secondary",
  blocked: "destructive",
  cancelled: "destructive",
};

export const KANBAN_COLUMNS: TaskStatus[] = [
  "backlog",
  "planned",
  "in_progress",
  "in_review",
  "done",
  "blocked",
];

export const PRIORITY_LABEL: Record<string, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};

export const PRIORITY_VARIANT: Record<string, BadgeProps["variant"]> = {
  low: "outline",
  medium: "info",
  high: "warning",
  urgent: "destructive",
};

export const PRIORITY_ORDER: Record<string, number> = {
  urgent: 0,
  high: 1,
  medium: 2,
  low: 3,
};

export const CAPACITY_STATUS_LABEL: Record<CapacityStatus, string> = {
  available: "Available",
  optimal: "Optimal",
  full: "Full",
  overloaded: "Overloaded",
};

export const CAPACITY_STATUS_VARIANT: Record<CapacityStatus, BadgeProps["variant"]> = {
  available: "outline",
  optimal: "success",
  full: "warning",
  overloaded: "destructive",
};

export const CAPACITY_STATUS_BAR: Record<CapacityStatus, string> = {
  available: "bg-sky-400",
  optimal: "bg-emerald-500",
  full: "bg-amber-500",
  overloaded: "bg-rose-500",
};

/**
 * Classify a utilization percentage into a workload health bucket.
 * 0–40% available, 40–90% optimal, 91–100% full, >100% overloaded.
 */
export function classifyUtilization(pct: number): CapacityStatus {
  if (pct < 40) return "available";
  if (pct <= 90) return "optimal";
  if (pct <= 100) return "full";
  return "overloaded";
}

export function projectStatusLabel(s: string): string {
  return PROJECT_STATUS_LABEL[s] ?? s;
}

export function taskStatusLabel(s: string): string {
  return TASK_STATUS_LABEL[s] ?? s;
}

export function priorityLabel(p: string): string {
  return PRIORITY_LABEL[p] ?? p;
}

export type ProjectFormDefaults = {
  id?: string;
  name?: string;
  code?: string;
  description?: string | null;
  departmentId?: string | null;
  managerId?: string | null;
  status?: ProjectStatus;
  priority?: ProjectPriority;
  startDate?: string | null;
  targetEndDate?: string | null;
  budget?: number;
  currency?: string;
};

export type TaskFormDefaults = {
  id?: string;
  projectId?: string;
  taskNumber?: string;
  title?: string;
  description?: string | null;
  assigneeId?: string | null;
  priority?: TaskPriority;
  status?: TaskStatus;
  estimatedHours?: number;
  loggedHours?: number;
  startDate?: string | null;
  dueDate?: string | null;
  tags?: string[] | null;
};

export const CURRENCIES = [
  { id: "IDR", label: "IDR — Indonesian Rupiah" },
  { id: "USD", label: "USD — US Dollar" },
  { id: "SGD", label: "SGD — Singapore Dollar" },
  { id: "EUR", label: "EUR — Euro" },
  { id: "GBP", label: "GBP — British Pound" },
  { id: "JPY", label: "JPY — Japanese Yen" },
];
