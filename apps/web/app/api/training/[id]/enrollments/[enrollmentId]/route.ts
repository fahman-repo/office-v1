import { NextResponse } from "next/server";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { requireUser, requirePermission } from "@/lib/api-guard";
import { recordAudit, snapshot } from "@/lib/audit";
import { getTrainingById } from "@/lib/training-queries";

export const dynamic = "force-dynamic";

const decideSchema = z.object({
  decision: z.enum(["approved", "rejected", "waitlisted", "cancelled", "completed", "no_show"]),
  note: z.string().max(500).optional(),
  attendanceScore: z.number().min(0).max(100).optional(),
});

/**
 * HR decision on an enrollment.
 * - decision='approved' / 'rejected' / 'waitlisted' are valid for pending requests.
 * - decision='cancelled' is valid for the employee themselves (self-cancel).
 * - decision='completed' / 'no_show' are valid for HR after the training date.
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string; enrollmentId: string }> },
) {
  const { id, enrollmentId } = await params;
  let actor;
  try {
    actor = await requireUser();
  } catch (res) {
    return res as Response;
  }
  try { await requirePermission(actor, "training", "update"); } catch (res) { return res as Response; }
  const training = await getTrainingById(id);
  if (!training) {
    return NextResponse.json({ error: "Training not found" }, { status: 404 });
  }
  const enrollment = await db
    .select()
    .from(schema.trainingEnrollments)
    .where(eq(schema.trainingEnrollments.id, enrollmentId))
    .get();
  if (!enrollment) {
    return NextResponse.json({ error: "Enrollment not found" }, { status: 404 });
  }
  if (enrollment.trainingId !== id) {
    return NextResponse.json({ error: "Enrollment does not belong to this training" }, { status: 400 });
  }
  const body = await request.json().catch(() => null);
  const parsed = decideSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid payload", details: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const { decision, note, attendanceScore } = parsed.data;

  // Decide the actor's permission per branch.
  // While auth is stubbed, all actors are HR-capable AND can act as the
  // employee. Real auth will narrow this: cancelled by self, decided by HR.
  const isHrActor = true;
  const isSelf = actor.id === enrollment.employeeId;

  if (decision === "approved" || decision === "rejected" || decision === "waitlisted") {
    if (!isHrActor) {
      return NextResponse.json({ error: "Only HR can decide" }, { status: 403 });
    }
    if (enrollment.status !== "pending") {
      return NextResponse.json(
        { error: `Cannot decide an enrollment with status '${enrollment.status}'` },
        { status: 409 },
      );
    }
  }
  if (decision === "cancelled" && (enrollment.status === "completed" || enrollment.status === "cancelled")) {
    return NextResponse.json(
      { error: "Cannot cancel a completed or already-cancelled enrollment" },
      { status: 409 },
    );
  }
  if (decision === "cancelled") {
    if (!isSelf && !isHrActor) {
      return NextResponse.json({ error: "Only the employee or HR can cancel" }, { status: 403 });
    }
    if (enrollment.status === "completed") {
      return NextResponse.json({ error: "Cannot cancel a completed enrollment" }, { status: 409 });
    }
  }
  if (decision === "completed" || decision === "no_show") {
    if (!isHrActor) {
      return NextResponse.json({ error: "Only HR can mark attendance" }, { status: 403 });
    }
    if (training.status !== "completed" && training.status !== "in_progress") {
      return NextResponse.json(
        { error: "Training must be in progress or completed to mark attendance" },
        { status: 409 },
      );
    }
  }

  const now = new Date();
  const next: Record<string, unknown> = {
    status: decision,
    decidedBy: isSelf && decision === "cancelled" ? null : actor.id,
    decidedAt: decision === "cancelled" && isSelf ? null : now,
    decisionNote: note ?? enrollment.decisionNote,
  };
  if (decision === "cancelled") {
    next.cancelledAt = now;
    next.cancellationReason = note ?? "Cancelled.";
  } else if (enrollment.status === "cancelled") {
    // Re-activating a previously cancelled enrollment.
    next.cancelledAt = null;
    next.cancellationReason = null;
  }
  if (decision === "completed" && attendanceScore !== undefined) {
    next.attendanceScore = attendanceScore;
  }

  const [updated] = await db
    .update(schema.trainingEnrollments)
    .set(next)
    .where(eq(schema.trainingEnrollments.id, enrollmentId))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Failed to update" }, { status: 500 });
  }
  await recordAudit({
    entity: "training_enrollment",
    entityId: enrollmentId,
    action: "update",
    oldValues: snapshot(enrollment as unknown as Record<string, unknown>),
    newValues: snapshot(updated as unknown as Record<string, unknown>),
  });
  return NextResponse.json({ data: updated });
}
