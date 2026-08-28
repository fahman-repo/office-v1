import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq, sql, desc } from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requirePermission } from "@/lib/api-guard";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "tasks", "view"); } catch (res) { return res as Response; }
  void user;

  const { id } = await params;
  const rows = await db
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
    .where(eq(schema.taskTimeLogs.taskId, id))
    .orderBy(desc(schema.taskTimeLogs.workDate));
  return NextResponse.json(rows);
}

const createSchema = z.object({
  hours: z.number().positive().max(24),
  workDate: z
    .string()
    .min(1)
    .transform((s) => new Date(s)),
  note: z.string().max(2000).optional().nullable(),
  employeeId: z.string().min(1).optional(),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "tasks", "update"); } catch (res) { return res as Response; }
  const actor = await getCurrentUser();
  void actor;

  const { id } = await params;
  const [task] = await db
    .select()
    .from(schema.tasks)
    .where(eq(schema.tasks.id, id))
    .limit(1);
  if (!task) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  const body = await request.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const data = parsed.data;
  const employeeId = data.employeeId ?? task.assigneeId;
  if (!employeeId) {
    return NextResponse.json(
      { error: "Task has no assignee; provide an employee to log time for." },
      { status: 409 },
    );
  }

  try {
    const [created] = await db
      .insert(schema.taskTimeLogs)
      .values({
        taskId: id,
        employeeId,
        hours: data.hours,
        workDate: data.workDate,
        note: data.note ?? null,
      })
      .returning();
    // Increment the task's logged hours aggregate.
    const [updated] = await db
      .update(schema.tasks)
      .set({
        loggedHours: sql`COALESCE(${schema.tasks.loggedHours}, 0) + ${data.hours}`,
        updatedAt: new Date(),
      })
      .where(eq(schema.tasks.id, id))
      .returning();
    void recordAudit({
      entity: "task_time_log",
      entityId: created.id,
      action: "create",
      oldValues: null,
      newValues: snapshot({
        ...created,
        taskLoggedHoursAfter: updated?.loggedHours,
      }),
    });
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Insert failed" },
      { status: 409 },
    );
  }
}
