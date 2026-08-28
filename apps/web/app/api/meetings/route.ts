import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { like, or, eq, and, sql, gte, lte, asc } from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requirePermission } from "@/lib/api-guard";
import { MEETING_STATUSES } from "@office/db/schema";

export const dynamic = "force-dynamic";

type MeetingStatus = (typeof MEETING_STATUSES)[number];

export async function GET(request: Request) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "meetings", "view"); } catch (res) { return res as Response; }
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") ?? undefined;
  const status = searchParams.get("status") ?? undefined;
  const dateFrom = searchParams.get("dateFrom") ?? undefined;
  const dateTo = searchParams.get("dateTo") ?? undefined;

  const filters = [];
  if (q) {
    filters.push(
      or(
        like(schema.meetings.title, `%${q}%`),
        like(schema.meetings.location, `%${q}%`),
        like(schema.meetings.notes, `%${q}%`),
      ),
    );
  }
  if (status) {
    filters.push(eq(schema.meetings.status, status as MeetingStatus));
  }
  if (dateFrom) {
    filters.push(gte(schema.meetings.date, dateFrom));
  }
  if (dateTo) {
    filters.push(lte(schema.meetings.date, dateTo));
  }

  const rows = await db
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
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(asc(schema.meetings.date), asc(schema.meetings.startTime));

  return NextResponse.json(rows);
}

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const createSchema = z
  .object({
    title: z.string().min(1).max(300),
    date: z.string().regex(DATE_RE, "Date must be YYYY-MM-DD"),
    startTime: z.string().regex(TIME_RE, "Start time must be HH:MM"),
    endTime: z.string().regex(TIME_RE, "End time must be HH:MM"),
    location: z.string().max(300).optional().nullable(),
    meetingLink: z.string().max(2000).optional().nullable(),
    organizerId: z.string().min(1).optional(),
    notes: z.string().max(2000).optional().nullable(),
  })
  .refine(
    (data) => data.endTime > data.startTime,
    {
      message: "End time must be after start time.",
      path: ["endTime"],
    },
  );

export async function POST(request: Request) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "meetings", "create"); } catch (res) { return res as Response; }
  const body = await request.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const data = parsed.data;

  // organizerId defaults to the current user.
  const organizerId = data.organizerId || user.id;

  // Resolve organizer to an employee (users.id may differ from employees.id).
  let resolvedOrganizerId: string;
  if (organizerId === user.id) {
    // Current user: find linked employee by user_id, then email, then
    // fall back to the first active employee.
    const byUserId = await db
      .select({ id: schema.employees.id })
      .from(schema.employees)
      .where(eq(schema.employees.userId, user.id))
      .limit(1);
    const byEmail = byUserId[0]
      ? []
      : await db
          .select({ id: schema.employees.id })
          .from(schema.employees)
          .where(eq(schema.employees.email, user.email))
          .limit(1);
    if (byUserId[0]) {
      resolvedOrganizerId = byUserId[0].id;
    } else if (byEmail[0]) {
      resolvedOrganizerId = byEmail[0].id;
    } else {
      const anyEmp = await db
        .select({ id: schema.employees.id })
        .from(schema.employees)
        .orderBy(asc(schema.employees.firstName))
        .limit(1);
      resolvedOrganizerId = anyEmp[0]?.id ?? user.id;
    }
  } else {
    // Explicit organizer: verify the employee exists.
    const emp = await db
      .select({ id: schema.employees.id })
      .from(schema.employees)
      .where(eq(schema.employees.id, organizerId))
      .limit(1);
    if (!emp[0]) {
      return NextResponse.json(
        { error: "Organizer not found" },
        { status: 404 },
      );
    }
    resolvedOrganizerId = emp[0].id;
  }

  try {
    const [created] = await db
      .insert(schema.meetings)
      .values({
        title: data.title.trim(),
        date: data.date,
        startTime: data.startTime,
        endTime: data.endTime,
        location: data.location?.trim() || null,
        meetingLink: data.meetingLink?.trim() || null,
        organizerId: resolvedOrganizerId,
        notes: data.notes?.trim() || null,
        status: "scheduled",
      })
      .returning();
    void recordAudit({
      entity: "meeting",
      entityId: created.id,
      action: "create",
      oldValues: null,
      newValues: snapshot(created),
    });
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Insert failed" },
      { status: 409 },
    );
  }
}
