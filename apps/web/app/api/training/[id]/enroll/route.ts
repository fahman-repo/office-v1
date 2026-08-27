import { NextResponse } from "next/server";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { and, eq } from "drizzle-orm";
import { requireUser, requirePermission } from "@/lib/api-guard";
import { recordAudit, snapshot } from "@/lib/audit";
import { getTrainingById } from "@/lib/training-queries";

export const dynamic = "force-dynamic";

const enrollSchema = z.object({
  employeeId: z.string().min(1).optional(),
  note: z.string().max(500).optional(),
});

/**
 * Enroll an employee in a training.
 * - If `employeeId` is the current user, the row is created as a request
 *   (`status='pending'`, `employeeInitiated=true`) — it still needs HR approval.
 * - If `employeeId` is anyone else, only HR actors can do this, and the row
 *   is created as an HR assignment (`status='approved'`, `employeeInitiated=false`).
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  let actor;
  try {
    actor = await requireUser();
  } catch (res) {
    return res as Response;
  }
  try { await requirePermission(actor, "training", "view"); } catch (res) { return res as Response; }
  const training = await getTrainingById(id);
  if (!training) {
    return NextResponse.json({ error: "Training not found" }, { status: 404 });
  }
  if (training.status === "cancelled" || training.status === "draft" || training.status === "completed") {
    return NextResponse.json(
      { error: `Cannot enroll in a ${training.status} training` },
      { status: 409 },
    );
  }
  const body = await request.json().catch(() => null);
  const parsed = enrollSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid payload", details: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const { note } = parsed.data;
  const employeeId = parsed.data.employeeId ?? actor.id;

  // Check for existing enrollment.
  const existing = await db
    .select()
    .from(schema.trainingEnrollments)
    .where(
      and(
        eq(schema.trainingEnrollments.trainingId, id),
        eq(schema.trainingEnrollments.employeeId, employeeId),
      ),
    )
    .get();
  if (existing) {
    return NextResponse.json(
      { error: "Employee is already enrolled in this training" },
      { status: 409 },
    );
  }

  const isSelfRequest = actor.id === employeeId;
  // For now, while auth is stubbed, treat all actors as HR-capable so admins
  // can act on behalf of employees. When real auth is wired, restrict the
  // else-branch to isActorHr.
  const status: "pending" | "approved" = isSelfRequest ? "pending" : "approved";
  const decidedAt = isSelfRequest ? null : new Date();

  const [enrollment] = await db
    .insert(schema.trainingEnrollments)
    .values({
      trainingId: id,
      employeeId,
      status,
      employeeInitiated: isSelfRequest,
      decidedAt,
      decidedBy: isSelfRequest ? null : actor.id,
      decisionNote: note ?? null,
    })
    .returning();

  if (!enrollment) {
    return NextResponse.json({ error: "Failed to enroll" }, { status: 500 });
  }
  await recordAudit({
    entity: "training_enrollment",
    entityId: enrollment.id,
    action: "create",
    oldValues: null,
    newValues: snapshot(enrollment as unknown as Record<string, unknown>),
  });
  return NextResponse.json({ data: enrollment }, { status: 201 });
}
