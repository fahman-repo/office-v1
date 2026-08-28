import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requirePermission } from "@/lib/api-guard";
import { MEETING_STATUSES } from "@office/db/schema";

export const dynamic = "force-dynamic";

type MeetingStatus = (typeof MEETING_STATUSES)[number];

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "meetings", "view"); } catch (res) { return res as Response; }
  void user;

  const { id } = await params;
  const [row] = await db
    .select({
      id: schema.meetings.id,
      title: schema.meetings.title,
      date: schema.meetings.date,
      startTime: schema.meetings.startTime,
      endTime: schema.meetings.endTime,
      location: schema.meetings.location,
      meetingLink: schema.meetings.meetingLink,
      organizerId: schema.meetings.organizerId,
      notes: schema.meetings.notes,
      status: schema.meetings.status,
      createdAt: schema.meetings.createdAt,
      updatedAt: schema.meetings.updatedAt,
      organizerName: sql<string | null>`(SELECT e.first_name || ' ' || e.last_name FROM employees e WHERE e.id = ${schema.meetings.organizerId})`,
      organizerEmail: sql<string | null>`(SELECT e.email FROM employees e WHERE e.id = ${schema.meetings.organizerId})`,
    })
    .from(schema.meetings)
    .where(eq(schema.meetings.id, id))
    .limit(1);
  if (!row) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json(row);
}

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const updateSchema = z
  .object({
    title: z.string().min(1).max(300).optional(),
    date: z.string().regex(DATE_RE, "Date must be YYYY-MM-DD").optional(),
    startTime: z.string().regex(TIME_RE, "Start time must be HH:MM").optional(),
    endTime: z.string().regex(TIME_RE, "End time must be HH:MM").optional(),
    location: z.string().max(300).optional().nullable(),
    meetingLink: z.string().max(2000).optional().nullable(),
    organizerId: z.string().min(1).optional(),
    notes: z.string().max(2000).optional().nullable(),
    status: z.enum(MEETING_STATUSES).optional(),
    action: z.enum(["update", "cancel", "complete"]).optional(),
  })
  .refine(
    (data) => !data.startTime || !data.endTime || data.endTime > data.startTime,
    {
      message: "End time must be after start time.",
      path: ["endTime"],
    },
  );

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "meetings", "update"); } catch (res) { return res as Response; }
  const { id } = await params;
  const body = await request.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const existing = await db
    .select()
    .from(schema.meetings)
    .where(eq(schema.meetings.id, id))
    .limit(1);
  if (existing.length === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const req = existing[0]!;
  const current = req.status as MeetingStatus;

  if (parsed.data.action === "cancel") {
    if (current === "cancelled" || current === "completed") {
      return NextResponse.json(
        { error: `Cannot cancel a meeting in status "${current}".` },
        { status: 409 },
      );
    }
  }

  if (parsed.data.action === "complete") {
    if (current !== "scheduled") {
      return NextResponse.json(
        { error: `Cannot complete a meeting in status "${current}".` },
        { status: 409 },
      );
    }
  }

  // Status transitions are only allowed through the action shortcuts.
  if (
    parsed.data.status &&
    parsed.data.status !== current &&
    !parsed.data.action
  ) {
    return NextResponse.json(
      { error: "Use the cancel or complete action to change the meeting status." },
      { status: 400 },
    );
  }

  const now = new Date();
  const updates: Record<string, unknown> = { updatedAt: now };

  switch (parsed.data.action) {
    case "cancel": {
      updates.status = "cancelled";
      break;
    }
    case "complete": {
      updates.status = "completed";
      break;
    }
    default: {
      const { action, status: _status, ...fields } = parsed.data;
      void action; void _status;
      Object.assign(updates, fields);
      break;
    }
  }

  try {
    const [updated] = await db
      .update(schema.meetings)
      .set(updates)
      .where(eq(schema.meetings.id, id))
      .returning();
    void recordAudit({
      entity: "meeting",
      entityId: id,
      action: "update",
      oldValues: snapshot(req),
      newValues: snapshot(updated),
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
  try { await requirePermission(user, "meetings", "delete"); } catch (res) { return res as Response; }
  const { id } = await params;
  const existing = await db
    .select()
    .from(schema.meetings)
    .where(eq(schema.meetings.id, id))
    .limit(1);
  if (existing.length === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  try {
    await db.delete(schema.meetings).where(eq(schema.meetings.id, id));
    void recordAudit({
      entity: "meeting",
      entityId: id,
      action: "delete",
      oldValues: snapshot(existing[0]!),
      newValues: null,
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Delete failed" },
      { status: 409 },
    );
  }
}
