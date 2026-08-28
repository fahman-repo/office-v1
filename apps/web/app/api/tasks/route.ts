import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq, sql, desc, like, and, or } from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requirePermission } from "@/lib/api-guard";
import { listTasks } from "@/lib/work/work-queries";
import {
  TASK_STATUSES,
  TASK_PRIORITIES,
} from "@office/db/schema";

export const dynamic = "force-dynamic";

type TaskStatus = (typeof TASK_STATUSES)[number];
type TaskPriority = (typeof TASK_PRIORITIES)[number];

export async function GET(request: Request) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "tasks", "view"); } catch (res) { return res as Response; }
  void user;

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") ?? undefined;
  const projectId = searchParams.get("projectId") ?? undefined;
  const assigneeId = searchParams.get("assigneeId") ?? undefined;
  const status = searchParams.get("status") ?? undefined;
  const priority = searchParams.get("priority") ?? undefined;

  if (!q && !projectId && !assigneeId && !status && !priority) {
    return NextResponse.json(await listTasks());
  }

  const conds = [] as ReturnType<typeof eq>[];
  if (projectId) conds.push(eq(schema.tasks.projectId, projectId));
  if (assigneeId) conds.push(eq(schema.tasks.assigneeId, assigneeId));
  if (status) conds.push(eq(schema.tasks.status, status as TaskStatus));
  if (priority) conds.push(eq(schema.tasks.priority, priority as TaskPriority));
  if (q) {
    conds.push(
      or(
        like(schema.tasks.title, `%${q}%`),
        like(schema.tasks.taskNumber, `%${q}%`),
        like(schema.tasks.description, `%${q}%`),
      )!,
    );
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

  return NextResponse.json(rows);
}

const createSchema = z
  .object({
    projectId: z.string().min(1),
    taskNumber: z.string().min(1).max(40).optional(),
    title: z.string().min(1).max(200),
    description: z.string().max(2000).optional().nullable(),
    assigneeId: z.string().min(1).optional().nullable(),
    status: z.enum(TASK_STATUSES).default("planned"),
    priority: z.enum(TASK_PRIORITIES).default("medium"),
    estimatedHours: z.number().nonnegative().default(0),
    loggedHours: z.number().nonnegative().default(0),
    startDate: z
      .string()
      .min(1)
      .transform((s) => new Date(s))
      .optional()
      .nullable(),
    dueDate: z
      .string()
      .min(1)
      .transform((s) => new Date(s))
      .optional()
      .nullable(),
    orderIndex: z.number().int().nonnegative().default(0),
    tags: z.array(z.string().min(1).max(40)).max(20).optional().nullable(),
  })
  .refine(
    (data) =>
      !data.startDate ||
      !data.dueDate ||
      data.dueDate.getTime() >= data.startDate.getTime(),
    {
      message: "Due date must be on or after the start date.",
      path: ["dueDate"],
    },
  );

async function nextTaskNumber(projectId: string): Promise<string> {
  const [project] = await db
    .select({ code: schema.projects.code })
    .from(schema.projects)
    .where(eq(schema.projects.id, projectId))
    .limit(1);
  const prefix = (project?.code ?? "PRJ").toUpperCase();
  const rows = await db
    .select({ taskNumber: schema.tasks.taskNumber })
    .from(schema.tasks)
    .where(
      and(
        eq(schema.tasks.projectId, projectId),
        like(schema.tasks.taskNumber, `${prefix}-T%`),
      ),
    );
  const used = new Set(rows.map((r) => r.taskNumber));
  let next = rows.length + 1;
  while (used.has(`${prefix}-T${String(next).padStart(3, "0")}`)) {
    next += 1;
  }
  return `${prefix}-T${String(next).padStart(3, "0")}`;
}

export async function POST(request: Request) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "tasks", "create"); } catch (res) { return res as Response; }
  void user;

  const body = await request.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const data = parsed.data;
  const taskNumber = data.taskNumber ?? (await nextTaskNumber(data.projectId));

  try {
    const [created] = await db
      .insert(schema.tasks)
      .values({
        projectId: data.projectId,
        taskNumber,
        title: data.title,
        description: data.description ?? null,
        assigneeId: data.assigneeId ?? null,
        status: data.status as TaskStatus,
        priority: data.priority as TaskPriority,
        estimatedHours: data.estimatedHours,
        loggedHours: data.loggedHours,
        startDate: data.startDate ?? null,
        dueDate: data.dueDate ?? null,
        orderIndex: data.orderIndex,
        tags: data.tags ?? null,
      })
      .returning();
    void recordAudit({
      entity: "task",
      entityId: created.id,
      action: "create",
      oldValues: null,
      newValues: snapshot(created as unknown as Record<string, unknown>),
    });
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Insert failed" },
      { status: 409 },
    );
  }
}
