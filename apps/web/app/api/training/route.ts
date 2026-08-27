import { NextResponse } from "next/server";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { requireUser, requirePermission } from "@/lib/api-guard";
import { recordAudit, snapshot } from "@/lib/audit";
import {
  TRAINING_CATEGORIES,
  TRAINING_LOCATIONS,
  TRAINING_STATUSES,
} from "@office/db/schema";
import { getTrainingStats, listTrainings } from "@/lib/training-queries";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(2000).optional().nullable(),
  category: z.enum(TRAINING_CATEGORIES).default("other"),
  startAt: z.union([z.string(), z.number(), z.date()]).transform((v) => new Date(v)),
  endAt: z.union([z.string(), z.number(), z.date()]).transform((v) => new Date(v)),
  location: z.enum(TRAINING_LOCATIONS).default("office"),
  venue: z.string().max(200).optional().nullable(),
  trainerName: z.string().min(1).max(200),
  trainerEmail: z.string().email().optional().nullable(),
  capacity: z.number().int().positive().optional().nullable(),
  materialsUrl: z.string().url().optional().nullable(),
  prerequisites: z.string().max(2000).optional().nullable(),
  status: z.enum(TRAINING_STATUSES).default("draft"),
  publish: z.boolean().optional(),
});

export async function GET(request: Request) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "training", "view"); } catch (res) { return res as Response; }
  const url = new URL(request.url);
  const q = url.searchParams.get("q")?.trim() || undefined;
  const status = url.searchParams.get("status") ?? undefined;
  const category = url.searchParams.get("category") ?? undefined;
  const startFromStr = url.searchParams.get("startFrom");
  const startToStr = url.searchParams.get("startTo");
  const view = url.searchParams.get("view");

  if (view === "stats") {
    const stats = await getTrainingStats();
    return NextResponse.json({ data: stats });
  }

  const filter: Parameters<typeof listTrainings>[0] = {};
  if (q) filter.q = q;
  if (status && (TRAINING_STATUSES as readonly string[]).includes(status)) {
    filter.status = status as (typeof TRAINING_STATUSES)[number];
  }
  if (category && (TRAINING_CATEGORIES as readonly string[]).includes(category)) {
    filter.category = category as (typeof TRAINING_CATEGORIES)[number];
  }
  if (startFromStr) filter.startFrom = new Date(startFromStr);
  if (startToStr) filter.startTo = new Date(startToStr);

  const rows = await listTrainings(filter);
  return NextResponse.json({ data: rows });
}

export async function POST(request: Request) {
  let actor;
  try {
    actor = await requireUser();
  } catch (res) {
    return res as Response;
  }
  try { await requirePermission(actor, "training", "create"); } catch (res) { return res as Response; }
  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid payload", details: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const input = parsed.data;
  if (input.endAt <= input.startAt) {
    return NextResponse.json(
      { error: "End time must be after start time" },
      { status: 400 },
    );
  }
  const status = input.publish ? "scheduled" : input.status;
  const [created] = await db
    .insert(schema.trainings)
    .values({
      title: input.title,
      description: input.description ?? null,
      category: input.category,
      startAt: input.startAt,
      endAt: input.endAt,
      location: input.location,
      venue: input.venue ?? null,
      trainerName: input.trainerName,
      trainerEmail: input.trainerEmail ?? null,
      capacity: input.capacity ?? null,
      materialsUrl: input.materialsUrl ?? null,
      prerequisites: input.prerequisites ?? null,
      status,
      createdBy: actor.id,
    })
    .returning();
  if (!created) {
    return NextResponse.json({ error: "Failed to create" }, { status: 500 });
  }
  await recordAudit({
    entity: "training",
    entityId: created.id,
    action: "create",
    oldValues: null,
    newValues: snapshot(created as unknown as Record<string, unknown>),
  });
  return NextResponse.json({ data: created }, { status: 201 });
}
