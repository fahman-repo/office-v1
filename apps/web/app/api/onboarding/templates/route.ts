import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { requireUser, requireRole, requirePermission } from "@/lib/api-guard";
import { recordAudit, snapshot } from "@/lib/audit";
import { desc, eq, sql } from "drizzle-orm";
import { createTemplateSchema } from "@/lib/onboarding";

export const dynamic = "force-dynamic";

export async function GET() {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "onboarding_templates", "view"); } catch (res) { return res as Response; }
  const rows = await db
    .select({
      id: schema.onboardingTemplates.id,
      name: schema.onboardingTemplates.name,
      description: schema.onboardingTemplates.description,
      departmentId: schema.onboardingTemplates.departmentId,
      departmentName: schema.departments.name,
      estimatedDays: schema.onboardingTemplates.estimatedDays,
      createdAt: schema.onboardingTemplates.createdAt,
      updatedAt: schema.onboardingTemplates.updatedAt,
      taskCount: sql<number>`(SELECT COUNT(*) FROM onboarding_template_tasks t WHERE t.template_id = ${schema.onboardingTemplates.id})`,
      planCount: sql<number>`(SELECT COUNT(*) FROM onboarding_plans p WHERE p.template_id = ${schema.onboardingTemplates.id})`,
    })
    .from(schema.onboardingTemplates)
    .leftJoin(
      schema.departments,
      eq(schema.departments.id, schema.onboardingTemplates.departmentId),
    )
    .orderBy(desc(schema.onboardingTemplates.createdAt));

  return NextResponse.json({ data: rows });
}

export async function POST(request: Request) {
  let actor;
  try { actor = await requireUser(); } catch (res) { return res as Response; }
  try { requireRole(actor, "admin"); } catch (res) { return res as Response; }
  const body = await request.json().catch(() => null);
  const parsed = createTemplateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid payload", details: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const input = parsed.data;
  try {
    const [created] = await db
      .insert(schema.onboardingTemplates)
      .values({
        name: input.name,
        description: input.description ?? null,
        departmentId: input.departmentId ?? null,
        estimatedDays: input.estimatedDays ?? null,
        createdBy: actor.id,
      })
      .returning();
    if (!created) {
      return NextResponse.json({ error: "Failed to create" }, { status: 500 });
    }
    if (input.tasks.length > 0) {
      await db.insert(schema.onboardingTemplateTasks).values(
        input.tasks.map((t, idx) => ({
          templateId: created.id,
          title: t.title,
          description: t.description ?? null,
          category: t.category,
          ownerRole: t.ownerRole,
          dueOffsetDays: t.dueOffsetDays,
          trainingId: t.category === "training" ? t.trainingId ?? null : null,
          orderIndex: idx,
        })),
      );
    }
    await recordAudit({
      entity: "onboarding_template",
      entityId: created.id,
      action: "create",
      oldValues: null,
      newValues: snapshot(created as unknown as Record<string, unknown>),
    });
    const tasks = await db
      .select()
      .from(schema.onboardingTemplateTasks)
      .where(eq(schema.onboardingTemplateTasks.templateId, created.id))
      .orderBy(schema.onboardingTemplateTasks.orderIndex);
    return NextResponse.json({ data: { ...created, tasks } }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && /UNIQUE/i.test(err.message)) {
      return NextResponse.json(
        { error: "A template with that name already exists" },
        { status: 409 },
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Insert failed" },
      { status: 500 },
    );
  }
}
