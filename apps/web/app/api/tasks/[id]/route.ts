import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requirePermission } from "@/lib/api-guard";
import {
  TASK_STATUSES,
  TASK_PRIORITIES,
} from "@office/db/schema";

export const dynamic = "force-dynamic";

type TaskStatus = (typeof TASK_STATUSES)[number];
type TaskPriority = (typeof TASK_PRIORITIES)[number];

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "tasks", "view"); } catch (res) { return res as Response; }
  void user;

  const { id } = await params;
  const [row] = await db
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
    .where(eq(schema.tasks.id, id))
    .limit(1);
  if (!row) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json(row);
}

const updateSchema = z
  .object({
    title: z.string().min(1).max(200).optional(),
    description: z.string().max(2000).optional().nullable(),
    assigneeId: z.string().min(1).optional().nullable(),
    status: z.enum(TASK_STATUSES).optional(),
    priority: z.enum(TASK_PRIORITIES).optional(),
    estimatedHours: z.number().nonnegative().optional(),
    loggedHours: z.number().nonnegative().optional(),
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
    completedAt: z
      .string()
      .min(1)
      .transform((s) => new Date(s))
      .optional()
      .nullable(),
    orderIndex: z.number().int().nonnegative().optional(),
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

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "tasks", "update"); } catch (res) { return res as Response; }
  void user;

  const { id } = await params;
  const body = await request.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const data = parsed.data;

  const [existing] = await db
    .select()
    .from(schema.tasks)
    .where(eq(schema.tasks.id, id))
    .limit(1);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const update: Record<string, unknown> = { updatedAt: new Date() };
  if (data.title !== undefined) update.title = data.title;
  if (data.description !== undefined) update.description = data.description;
  if (data.assigneeId !== undefined) update.assigneeId = data.assigneeId;
  if (data.status !== undefined) {
    update.status = data.status as TaskStatus;
    if (data.status === "done" && !existing.completedAt) {
      update.completedAt = new Date();
    } else if (data.status !== "done" && existing.completedAt) {
      update.completedAt = null;
    }
  }
  if (data.priority !== undefined) update.priority = data.priority as TaskPriority;
  if (data.estimatedHours !== undefined) update.estimatedHours = data.estimatedHours;
  if (data.loggedHours !== undefined) update.loggedHours = data.loggedHours;
  if (data.startDate !== undefined) update.startDate = data.startDate;
  if (data.dueDate !== undefined) update.dueDate = data.dueDate;
  if (data.completedAt !== undefined) update.completedAt = data.completedAt;
  if (data.orderIndex !== undefined) update.orderIndex = data.orderIndex;
  if (data.tags !== undefined) update.tags = data.tags;

  try {
    const [updated] = await db
      .update(schema.tasks)
      .set(update)
      .where(eq(schema.tasks.id, id))
      .returning();
    void recordAudit({
      entity: "task",
      entityId: id,
      action: "update",
      oldValues: snapshot(existing as unknown as Record<string, unknown>),
      newValues: snapshot(updated as unknown as Record<string, unknown>),
    });
    return NextResponse.json(updated);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed" },
      { status: 409 },
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "tasks", "delete"); } catch (res) { return res as Response; }
  void user;

  const { id } = await params;
  const [existing] = await db
    .select()
    .from(schema.tasks)
    .where(eq(schema.tasks.id, id))
    .limit(1);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  try {
    await db.delete(schema.tasks).where(eq(schema.tasks.id, id));
    void recordAudit({
      entity: "task",
      entityId: id,
      action: "delete",
      oldValues: snapshot(existing as unknown as Record<string, unknown>),
      newValues: null,
    });
    return NextResponse.json({ id });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Delete failed" },
      { status: 409 },
    );
  }
}
