import { z } from "zod";
import {
  ONBOARDING_OWNER_ROLES,
  ONBOARDING_PLAN_STATUSES,
  ONBOARDING_TASK_CATEGORIES,
  ONBOARDING_TASK_STATUSES,
  type OnboardingTaskCategory,
  type OnboardingOwnerRole,
} from "@office/db/schema";

export {
  ONBOARDING_OWNER_ROLES,
  ONBOARDING_PLAN_STATUSES,
  ONBOARDING_TASK_CATEGORIES,
  ONBOARDING_TASK_STATUSES,
};

export const onboardingTaskCategorySchema = z.enum(ONBOARDING_TASK_CATEGORIES);
export const onboardingOwnerRoleSchema = z.enum(ONBOARDING_OWNER_ROLES);
export const onboardingPlanStatusSchema = z.enum(ONBOARDING_PLAN_STATUSES);
export const onboardingTaskStatusSchema = z.enum(ONBOARDING_TASK_STATUSES);

export const templateTaskInputSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(2000).optional().nullable(),
  category: onboardingTaskCategorySchema.default("other"),
  ownerRole: onboardingOwnerRoleSchema.default("hr"),
  dueOffsetDays: z.number().int().min(0).max(365).default(0),
  trainingId: z.string().optional().nullable(),
});

export const createTemplateSchema = z.object({
  name: z.string().min(1).max(120),
  description: z.string().max(2000).optional().nullable(),
  departmentId: z.string().optional().nullable(),
  estimatedDays: z.number().int().min(1).max(365).optional().nullable(),
  tasks: z.array(templateTaskInputSchema).default([]),
});

export const updateTemplateSchema = createTemplateSchema.partial().extend({
  tasks: z.array(templateTaskInputSchema).optional(),
});

export const createPlanSchema = z.object({
  employeeId: z.string().min(1),
  templateId: z.string().min(1).optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
});

export const updatePlanTaskSchema = z.object({
  status: onboardingTaskStatusSchema.optional(),
  note: z.string().max(2000).optional().nullable(),
});

export type TemplateTaskInput = z.infer<typeof templateTaskInputSchema>;
export type CreateTemplateInput = z.infer<typeof createTemplateSchema>;
export type UpdateTemplateInput = z.infer<typeof updateTemplateSchema>;
export type CreatePlanInput = z.infer<typeof createPlanSchema>;
export type UpdatePlanTaskInput = z.infer<typeof updatePlanTaskSchema>;

export type ProgressSummary = {
  total: number;
  completed: number;
  skipped: number;
  pending: number;
  percent: number;
};

export function computeProgress(
  tasks: { status: string }[],
): ProgressSummary {
  const total = tasks.length;
  if (total === 0) {
    return { total: 0, completed: 0, skipped: 0, pending: 0, percent: 0 };
  }
  let completed = 0;
  let skipped = 0;
  for (const t of tasks) {
    if (t.status === "completed") completed += 1;
    else if (t.status === "skipped") skipped += 1;
  }
  const denominator = Math.max(1, total - skipped);
  return {
    total,
    completed,
    skipped,
    pending: total - completed - skipped,
    percent: Math.round((completed / denominator) * 100),
  };
}

export function planTasksFromTemplate(
  templateTasks: {
    title: string;
    description: string | null;
    category: string;
    ownerRole: string;
    dueOffsetDays: number;
    trainingId: string | null;
    orderIndex: number;
  }[],
  startDate: Date,
): Array<{
  title: string;
  description: string | null;
  category: OnboardingTaskCategory;
  ownerRole: OnboardingOwnerRole;
  dueDate: Date | null;
  orderIndex: number;
  trainingId: string | null;
}> {
  return templateTasks.map((t) => ({
    title: t.title,
    description: t.description,
    category: t.category as OnboardingTaskCategory,
    ownerRole: t.ownerRole as OnboardingOwnerRole,
    dueDate: new Date(startDate.getTime() + t.dueOffsetDays * 86_400_000),
    orderIndex: t.orderIndex,
    trainingId: t.trainingId,
  }));
}

export function isTerminalPlanStatus(status: string): boolean {
  return status === "completed" || status === "cancelled";
}

export function isTaskEffectivelyDone(status: string): boolean {
  return status === "completed" || status === "skipped";
}

export function allTasksDone(tasks: { status: string }[]): boolean {
  if (tasks.length === 0) return false;
  return tasks.every((t) => isTaskEffectivelyDone(t.status));
}
