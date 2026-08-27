import { NextResponse } from "next/server";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { requireUser, requirePermission } from "@/lib/api-guard";
import { recordAudit, snapshot } from "@/lib/audit";
import {
  TRAINING_CATEGORIES,
  TRAINING_LOCATIONS,
  TRAINING_STATUSES,
} from "@office/db/schema";
import { getTrainingById } from "@/lib/training-queries";

export const dynamic = "force-dynamic";

const updateSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).optional().nullable(),
  category: z.enum(TRAINING_CATEGORIES).optional(),
  startAt: z.union([z.string(), z.number(), z.date()]).optional().transform((v) => (v === undefined ? undefined : new Date(v))),
  endAt: z.union([z.string(), z.number(), z.date()]).optional().transform((v) => (v === undefined ? undefined : new Date(v))),
  location: z.enum(TRAINING_LOCATIONS).optional(),
  venue: z.string().max(200).optional().nullable(),
  trainerName: z.string().min(1).max(200).optional(),
  trainerEmail: z.string().email().optional().nullable(),
  capacity: z.number().int().positive().optional().nullable(),
  materialsUrl: z.string().url().optional().nullable(),
  prerequisites: z.string().max(2000).optional().nullable(),
  status: z.enum(TRAINING_STATUSES).optional(),
  action: z.enum(["publish", "cancel", "complete", "start"]).optional(),
});

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "training", "view"); } catch (res) { return res as Response; }
  const { id } = await params;
  const training = await getTrainingById(id);
  if (!training) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ data: training });
}

export async function PATCH(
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
  const existing = await getTrainingById(id);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const body = await request.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid payload", details: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const input = parsed.data;

  // Build the patch.
  const next: Record<string, unknown> = {};
  if (input.title !== undefined) next.title = input.title;
  if (input.description !== undefined) next.description = input.description;
  if (input.category !== undefined) next.category = input.category;
  if (input.startAt !== undefined) next.startAt = input.startAt;
  if (input.endAt !== undefined) next.endAt = input.endAt;
  if (input.location !== undefined) next.location = input.location;
  if (input.venue !== undefined) next.venue = input.venue;
  if (input.trainerName !== undefined) next.trainerName = input.trainerName;
  if (input.trainerEmail !== undefined) next.trainerEmail = input.trainerEmail;
  if (input.capacity !== undefined) next.capacity = input.capacity;
  if (input.materialsUrl !== undefined) next.materialsUrl = input.materialsUrl;
  if (input.prerequisites !== undefined) next.prerequisites = input.prerequisites;

  // Action shortcuts.
  if (input.action === "publish") next.status = "scheduled";
  if (input.action === "cancel") next.status = "cancelled";
  if (input.action === "start") next.status = "in_progress";
  if (input.action === "complete") next.status = "completed";
  if (input.status && !input.action) next.status = input.status;

  if (Object.keys(next).length === 0) {
    return NextResponse.json({ data: existing });
  }

  next.updatedAt = new Date();

  // Validate ordering if both were touched.
  const newStart = (next.startAt as Date | undefined) ?? existing.startAt;
  const newEnd = (next.endAt as Date | undefined) ?? existing.endAt;
  if (newEnd <= newStart) {
    return NextResponse.json(
      { error: "End time must be after start time" },
      { status: 400 },
    );
  }

  const [updated] = await db
    .update(schema.trainings)
    .set(next)
    .where(eq(schema.trainings.id, id))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Failed to update" }, { status: 500 });
  }

  await recordAudit({
    entity: "training",
    entityId: id,
    action: "update",
    oldValues: snapshot(existing as unknown as Record<string, unknown>),
    newValues: snapshot(updated as unknown as Record<string, unknown>),
  });

  return NextResponse.json({ data: updated });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  let actor;
  try {
    actor = await requireUser();
  } catch (res) {
    return res as Response;
  }
  const existing = await getTrainingById(id);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  // Only allow deletion for draft and cancelled trainings. Active trainings
  // must be cancelled first to keep enrollment history.
  if (existing.status !== "draft" && existing.status !== "cancelled") {
    return NextResponse.json(
      { error: "Only draft or cancelled trainings can be deleted" },
      { status: 409 },
    );
  }
  await db.delete(schema.trainings).where(eq(schema.trainings.id, id));
  await recordAudit({
    entity: "training",
    entityId: id,
    action: "delete",
    oldValues: snapshot(existing as unknown as Record<string, unknown>),
    newValues: null,
  });
  return NextResponse.json({ data: { id } });
}
