import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq, sql, desc, like, and, or } from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requirePermission } from "@/lib/api-guard";
import { getCurrentUser } from "@/lib/session";
import { listProjects } from "@/lib/work/work-queries";
import {
  PROJECT_STATUSES,
  PROJECT_PRIORITIES,
} from "@office/db/schema";

export const dynamic = "force-dynamic";

type ProjectStatus = (typeof PROJECT_STATUSES)[number];
type ProjectPriority = (typeof PROJECT_PRIORITIES)[number];

export async function GET(request: Request) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "projects", "view"); } catch (res) { return res as Response; }
  void user;

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") ?? undefined;
  const status = searchParams.get("status") ?? undefined;
  const departmentId = searchParams.get("departmentId") ?? undefined;
  const managerId = searchParams.get("managerId") ?? undefined;

  if (!q && !status && !departmentId && !managerId) {
    return NextResponse.json(await listProjects());
  }

  const conds = [] as ReturnType<typeof eq>[];
  if (q) {
    conds.push(
      or(
        like(schema.projects.name, `%${q}%`),
        like(schema.projects.code, `%${q}%`),
        like(schema.projects.description, `%${q}%`),
      )!,
    );
  }
  if (status) conds.push(eq(schema.projects.status, status as ProjectStatus));
  if (departmentId) conds.push(eq(schema.projects.departmentId, departmentId));
  if (managerId) conds.push(eq(schema.projects.managerId, managerId));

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
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(schema.projects.createdAt));

  return NextResponse.json(
    rows.map((r) => ({
      ...r,
      progressPct:
        r.totalTasks && r.totalTasks > 0
          ? Math.round((r.doneTasks / r.totalTasks) * 100)
          : 0,
    })),
  );
}

const createSchema = z
  .object({
    name: z.string().min(1).max(200),
    code: z.string().min(1).max(40),
    description: z.string().max(2000).optional().nullable(),
    departmentId: z.string().min(1).optional().nullable(),
    managerId: z.string().min(1).optional().nullable(),
    status: z.enum(PROJECT_STATUSES).default("planning"),
    priority: z.enum(PROJECT_PRIORITIES).default("medium"),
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
    budget: z.number().nonnegative().default(0),
    currency: z.string().min(1).max(8).default("IDR"),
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

export async function POST(request: Request) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "projects", "create"); } catch (res) { return res as Response; }
  const actor = await getCurrentUser();
  void actor;

  const body = await request.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const data = parsed.data;

  try {
    const [created] = await db
      .insert(schema.projects)
      .values({
        name: data.name,
        code: data.code,
        description: data.description ?? null,
        departmentId: data.departmentId ?? null,
        managerId: data.managerId ?? null,
        status: data.status as ProjectStatus,
        priority: data.priority as ProjectPriority,
        startDate: data.startDate ?? null,
        targetEndDate: data.targetEndDate ?? null,
        budget: data.budget,
        currency: data.currency,
      })
      .returning();
    void recordAudit({
      entity: "project",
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
