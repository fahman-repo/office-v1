import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { requireUser, requireRole, requirePermission } from "@/lib/api-guard";
import { recordAudit, snapshot } from "@/lib/audit";
import { and, desc, eq, or, like, sql } from "drizzle-orm";
import { createPlanSchema, planTasksFromTemplate } from "@/lib/onboarding";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "onboarding_plans", "view"); } catch (res) { return res as Response; }
  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const employeeId = searchParams.get("employeeId");
  const q = searchParams.get("q");

  const filters = [];
  if (status) {
    filters.push(
      eq(
        schema.onboardingPlans.status,
        status as "not_started" | "in_progress" | "completed" | "cancelled",
      ),
    );
  }
  if (employeeId) {
    filters.push(eq(schema.onboardingPlans.employeeId, employeeId));
  }
  if (q) {
    filters.push(
      or(
        like(schema.employees.firstName, `%${q}%`),
        like(schema.employees.lastName, `%${q}%`),
        like(schema.onboardingTemplates.name, `%${q}%`),
      ),
    );
  }

  const rows = await db
    .select({
      id: schema.onboardingPlans.id,
      status: schema.onboardingPlans.status,
      startDate: schema.onboardingPlans.startDate,
      targetCompletionDate: schema.onboardingPlans.targetCompletionDate,
      completedAt: schema.onboardingPlans.completedAt,
      employeeId: schema.onboardingPlans.employeeId,
      employeeFirstName: schema.employees.firstName,
      employeeLastName: schema.employees.lastName,
      employeeEmail: schema.employees.email,
      employeeNumber: schema.employees.employeeNumber,
      templateId: schema.onboardingPlans.templateId,
      templateName: schema.onboardingTemplates.name,
      totalTasks: sql<number>`(SELECT COUNT(*) FROM onboarding_plan_tasks t WHERE t.plan_id = ${schema.onboardingPlans.id})`,
      completedTasks: sql<number>`(SELECT COUNT(*) FROM onboarding_plan_tasks t WHERE t.plan_id = ${schema.onboardingPlans.id} AND t.status = 'completed')`,
      skippedTasks: sql<number>`(SELECT COUNT(*) FROM onboarding_plan_tasks t WHERE t.plan_id = ${schema.onboardingPlans.id} AND t.status = 'skipped')`,
    })
    .from(schema.onboardingPlans)
    .leftJoin(
      schema.employees,
      eq(schema.employees.id, schema.onboardingPlans.employeeId),
    )
    .leftJoin(
      schema.onboardingTemplates,
      eq(schema.onboardingTemplates.id, schema.onboardingPlans.templateId),
    )
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(desc(schema.onboardingPlans.createdAt));

  return NextResponse.json({ data: rows });
}

export async function POST(request: Request) {
  let actor;
  try { actor = await requireUser(); } catch (res) { return res as Response; }
  try { requireRole(actor, "admin"); } catch (res) { return res as Response; }
  const body = await request.json().catch(() => null);
  const parsed = createPlanSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid payload", details: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const input = parsed.data;

  const [employee] = await db
    .select()
    .from(schema.employees)
    .where(eq(schema.employees.id, input.employeeId));
  if (!employee) {
    return NextResponse.json({ error: "Employee not found" }, { status: 404 });
  }
  if (employee.status === "terminated" || employee.status === "suspended") {
    return NextResponse.json(
      { error: `Cannot start onboarding for an employee with status ${employee.status}` },
      { status: 409 },
    );
  }

  const [existing] = await db
    .select({ id: schema.onboardingPlans.id })
    .from(schema.onboardingPlans)
    .where(eq(schema.onboardingPlans.employeeId, input.employeeId));
  if (existing) {
    return NextResponse.json(
      { error: "An onboarding plan already exists for this employee" },
      { status: 409 },
    );
  }

  let templateTasks: {
    title: string;
    description: string | null;
    category: string;
    ownerRole: string;
    dueOffsetDays: number;
    trainingId: string | null;
    orderIndex: number;
  }[] = [];
  if (input.templateId) {
    const [tpl] = await db
      .select()
      .from(schema.onboardingTemplates)
      .where(eq(schema.onboardingTemplates.id, input.templateId));
    if (!tpl) {
      return NextResponse.json(
        { error: "Template not found" },
        { status: 404 },
      );
    }
    templateTasks = await db
      .select({
        title: schema.onboardingTemplateTasks.title,
        description: schema.onboardingTemplateTasks.description,
        category: schema.onboardingTemplateTasks.category,
        ownerRole: schema.onboardingTemplateTasks.ownerRole,
        dueOffsetDays: schema.onboardingTemplateTasks.dueOffsetDays,
        trainingId: schema.onboardingTemplateTasks.trainingId,
        orderIndex: schema.onboardingTemplateTasks.orderIndex,
      })
      .from(schema.onboardingTemplateTasks)
      .where(
        eq(schema.onboardingTemplateTasks.templateId, input.templateId),
      )
      .orderBy(schema.onboardingTemplateTasks.orderIndex);
  } else {
    const start = new Date(employee.hireDate);
    templateTasks = [
      {
        title: "Sign employment paperwork",
        description: "Send and collect the offer letter and tax forms.",
        category: "paperwork",
        ownerRole: "hr",
        dueOffsetDays: 0,
        trainingId: null,
        orderIndex: 0,
      },
      {
        title: "Set up workstation & access",
        description: "Laptop, email, and required system accounts.",
        category: "equipment",
        ownerRole: "hr",
        dueOffsetDays: 1,
        trainingId: null,
        orderIndex: 1,
      },
      {
        title: "Welcome meeting with manager",
        description: "Discuss role expectations and first-week goals.",
        category: "meeting",
        ownerRole: "manager",
        dueOffsetDays: 2,
        trainingId: null,
        orderIndex: 2,
      },
      {
        title: "Complete required compliance training",
        description: null,
        category: "training",
        ownerRole: "employee",
        dueOffsetDays: 7,
        trainingId: null,
        orderIndex: 3,
      },
      {
        title: "30-day check-in",
        description: "Reflect on first month and adjust the plan.",
        category: "meeting",
        ownerRole: "manager",
        dueOffsetDays: 30,
        trainingId: null,
        orderIndex: 4,
      },
    ].map((t) => ({
      ...t,
      dueOffsetDays: Math.round(
        (new Date(start.getTime() + t.dueOffsetDays * 86_400_000).getTime() -
          start.getTime()) /
          86_400_000,
      ),
    }));
  }

  const startDate = new Date(employee.hireDate);
  const planTasks = planTasksFromTemplate(templateTasks, startDate);

  try {
    const [plan] = await db
      .insert(schema.onboardingPlans)
      .values({
        employeeId: employee.id,
        templateId: input.templateId ?? null,
        status: "in_progress",
        startDate,
        targetCompletionDate: input.templateId
          ? null
          : new Date(startDate.getTime() + 30 * 86_400_000),
        assignedBy: actor.id,
        notes: input.notes ?? null,
      })
      .returning();
    if (!plan) {
      return NextResponse.json({ error: "Failed to create plan" }, { status: 500 });
    }

    const createdTasks: { id: string; trainingId: string | null }[] = [];
    for (const t of planTasks) {
      let trainingEnrollmentId: string | null = null;
      if (t.category === "training" && t.trainingId) {
        const [enr] = await db
          .insert(schema.trainingEnrollments)
          .values({
            trainingId: t.trainingId,
            employeeId: employee.id,
            status: "approved",
            employeeInitiated: false,
            decidedAt: new Date(),
            decidedBy: actor.id,
          })
          .returning();
        trainingEnrollmentId = enr?.id ?? null;
      }
      const [task] = await db
        .insert(schema.onboardingPlanTasks)
        .values({
          planId: plan.id,
          title: t.title,
          description: t.description,
          category: t.category,
          ownerRole: t.ownerRole,
          dueDate: t.dueDate,
          orderIndex: t.orderIndex,
          trainingEnrollmentId,
        })
        .returning();
      if (task) createdTasks.push({ id: task.id, trainingId: trainingEnrollmentId });
    }

    if (employee.status !== "onboarding") {
      await db
        .update(schema.employees)
        .set({ status: "onboarding", updatedAt: new Date() })
        .where(eq(schema.employees.id, employee.id));
    }

    await recordAudit({
      entity: "onboarding_plan",
      entityId: plan.id,
      action: "create",
      oldValues: null,
      newValues: snapshot(plan as unknown as Record<string, unknown>),
    });

    const tasks = await db
      .select()
      .from(schema.onboardingPlanTasks)
      .where(eq(schema.onboardingPlanTasks.planId, plan.id))
      .orderBy(schema.onboardingPlanTasks.orderIndex);
    return NextResponse.json({ data: { ...plan, tasks } }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Insert failed" },
      { status: 500 },
    );
  }
}
