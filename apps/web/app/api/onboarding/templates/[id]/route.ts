import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { requireUser, requireRole, requirePermission } from "@/lib/api-guard";
import { recordAudit, snapshot } from "@/lib/audit";
import { eq, sql } from "drizzle-orm";
import { updateTemplateSchema } from "@/lib/onboarding";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

async function loadTemplate(id: string) {
  const [tpl] = await db
    .select()
    .from(schema.onboardingTemplates)
    .where(eq(schema.onboardingTemplates.id, id));
  if (!tpl) return null;
  const tasks = await db
    .select()
    .from(schema.onboardingTemplateTasks)
    .where(eq(schema.onboardingTemplateTasks.templateId, id))
    .orderBy(schema.onboardingTemplateTasks.orderIndex);
  return { ...tpl, tasks };
}

export async function GET(_request: Request, { params }: Ctx) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "onboarding_templates", "view"); } catch (res) { return res as Response; }
  const { id } = await params;
  const tpl = await loadTemplate(id);
  if (!tpl) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ data: tpl });
}

export async function PATCH(request: Request, { params }: Ctx) {
  let actor;
  try { actor = await requireUser(); } catch (res) { return res as Response; }
  try { requireRole(actor, "admin"); } catch (res) { return res as Response; }
  const { id } = await params;
  const body = await request.json().catch(() => null);
  const parsed = updateTemplateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid payload", details: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const before = await loadTemplate(id);
  if (!before) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const input = parsed.data;
  try {
    await db
      .update(schema.onboardingTemplates)
      .set({
        name: input.name ?? before.name,
        description:
          input.description !== undefined ? input.description : before.description,
        departmentId:
          input.departmentId !== undefined
            ? input.departmentId
            : before.departmentId,
        estimatedDays:
          input.estimatedDays !== undefined
            ? input.estimatedDays
            : before.estimatedDays,
        updatedAt: new Date(),
      })
      .where(eq(schema.onboardingTemplates.id, id));

    if (input.tasks) {
      await db
        .delete(schema.onboardingTemplateTasks)
        .where(eq(schema.onboardingTemplateTasks.templateId, id));
      if (input.tasks.length > 0) {
        await db.insert(schema.onboardingTemplateTasks).values(
          input.tasks.map((t, idx) => ({
            templateId: id,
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
    }
    const after = await loadTemplate(id);
    await recordAudit({
      entity: "onboarding_template",
      entityId: id,
      action: "update",
      oldValues: snapshot(before as unknown as Record<string, unknown>),
      newValues: snapshot((after ?? before) as unknown as Record<string, unknown>),
    });
    return NextResponse.json({ data: after });
  } catch (err) {
    if (err instanceof Error && /UNIQUE/i.test(err.message)) {
      return NextResponse.json(
        { error: "A template with that name already exists" },
        { status: 409 },
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed" },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: Request, { params }: Ctx) {
  let actor;
  try { actor = await requireUser(); } catch (res) { return res as Response; }
  try { requireRole(actor, "admin"); } catch (res) { return res as Response; }
  const { id } = await params;
  const [existing] = await db
    .select()
    .from(schema.onboardingTemplates)
    .where(eq(schema.onboardingTemplates.id, id));
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const [planUse] = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(schema.onboardingPlans)
    .where(eq(schema.onboardingPlans.templateId, id));
  if ((planUse?.count ?? 0) > 0) {
    return NextResponse.json(
      { error: "Cannot delete a template that is in use by a plan" },
      { status: 409 },
    );
  }
  await db
    .delete(schema.onboardingTemplates)
    .where(eq(schema.onboardingTemplates.id, id));
  await recordAudit({
    entity: "onboarding_template",
    entityId: id,
    action: "delete",
    oldValues: snapshot(existing as unknown as Record<string, unknown>),
    newValues: null,
  });
  return NextResponse.json({ data: { id } });
}
