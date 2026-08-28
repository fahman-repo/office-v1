import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requirePermission } from "@/lib/api-guard";
import {
  PROJECT_STATUSES,
  PROJECT_PRIORITIES,
} from "@office/db/schema";

export const dynamic = "force-dynamic";

type ProjectStatus = (typeof PROJECT_STATUSES)[number];
type ProjectPriority = (typeof PROJECT_PRIORITIES)[number];

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "projects", "view"); } catch (res) { return res as Response; }
  void user;

  const { id } = await params;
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
  if (!row) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({
    ...row,
    progressPct:
      row.totalTasks && row.totalTasks > 0
        ? Math.round((row.doneTasks / row.totalTasks) * 100)
        : 0,
  });
}

const updateSchema = z
  .object({
    name: z.string().min(1).max(200).optional(),
    code: z.string().min(1).max(40).optional(),
    description: z.string().max(2000).optional().nullable(),
    departmentId: z.string().min(1).optional().nullable(),
    managerId: z.string().min(1).optional().nullable(),
    status: z.enum(PROJECT_STATUSES).optional(),
    priority: z.enum(PROJECT_PRIORITIES).optional(),
    startDate: z
      .string()
      .min(1)
      .transform((s) => new Date(s))
      .optional()
      .nullable(),
    targetEndDate: z
      .string()
      .min(1)
      .transform((s) => new Date(s))
      .optional()
      .nullable(),
    actualEndDate: z
      .string()
      .min(1)
      .transform((s) => new Date(s))
      .optional()
      .nullable(),
    budget: z.number().nonnegative().optional(),
    currency: z.string().min(1).max(8).optional(),
  })
  .refine(
    (data) =>
      !data.startDate ||
      !data.targetEndDate ||
      data.targetEndDate.getTime() >= data.startDate.getTime(),
    {
      message: "Target end date must be on or after the start date.",
      path: ["targetEndDate"],
    },
  );

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "projects", "update"); } catch (res) { return res as Response; }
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
    .from(schema.projects)
    .where(eq(schema.projects.id, id))
    .limit(1);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const update: Record<string, unknown> = { updatedAt: new Date() };
  if (data.name !== undefined) update.name = data.name;
  if (data.code !== undefined) update.code = data.code;
  if (data.description !== undefined) update.description = data.description;
  if (data.departmentId !== undefined) update.departmentId = data.departmentId;
  if (data.managerId !== undefined) update.managerId = data.managerId;
  if (data.status !== undefined) update.status = data.status as ProjectStatus;
  if (data.priority !== undefined) update.priority = data.priority as ProjectPriority;
  if (data.startDate !== undefined) update.startDate = data.startDate;
  if (data.targetEndDate !== undefined) update.targetEndDate = data.targetEndDate;
  if (data.actualEndDate !== undefined) update.actualEndDate = data.actualEndDate;
  if (data.budget !== undefined) update.budget = data.budget;
  if (data.currency !== undefined) update.currency = data.currency;

  try {
    const [updated] = await db
      .update(schema.projects)
      .set(update)
      .where(eq(schema.projects.id, id))
      .returning();
    void recordAudit({
      entity: "project",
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
  try { await requirePermission(user, "projects", "delete"); } catch (res) { return res as Response; }
  void user;

  const { id } = await params;
  const [existing] = await db
    .select()
    .from(schema.projects)
    .where(eq(schema.projects.id, id))
    .limit(1);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  try {
    await db.delete(schema.projects).where(eq(schema.projects.id, id));
    void recordAudit({
      entity: "project",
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
