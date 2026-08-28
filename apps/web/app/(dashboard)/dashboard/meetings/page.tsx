import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CalendarPlus, CalendarRange, Users, CheckCircle2 } from "lucide-react";
import { db, schema } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { getEffectivePermissions } from "@/lib/permissions/guards";
import { sql, asc } from "drizzle-orm";
import { StatCard } from "@/components/dashboard/stat-card";
import { MeetingsDataTable } from "@/components/meetings/meetings-data-table";
import { MeetingNewButton } from "@/components/meetings/meeting-new-button";
import type { MeetingRow } from "@/components/data-table/columns/meeting-columns";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Meetings",
  description:
    "Schedule meetings, set a location or video link, and track their status.",
};

export default async function MeetingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const permissions = await getEffectivePermissions(user);
  if (!permissions.has("meetings.view")) {
    redirect("/dashboard");
  }
  const canCreate = permissions.has("meetings.create");
  const canUpdate = permissions.has("meetings.update");
  const canDelete = permissions.has("meetings.delete");

  const [meetingRows, employees, totals] = await Promise.all([
    db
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
      .orderBy(asc(schema.meetings.date), asc(schema.meetings.startTime)),
    db
      .select({
        id: schema.employees.id,
        name: sql<string>`${schema.employees.firstName} || ' ' || ${schema.employees.lastName}`,
        email: schema.employees.email,
      })
      .from(schema.employees)
      .orderBy(schema.employees.firstName),
    db
      .select({
        total: sql<number>`COUNT(*)`,
        scheduled: sql<number>`SUM(CASE WHEN status = 'scheduled' THEN 1 ELSE 0 END)`,
        today: sql<number>`SUM(CASE WHEN date = ${todayISO()} THEN 1 ELSE 0 END)`,
        completed: sql<number>`SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END)`,
      })
      .from(schema.meetings),
  ]);

  const counts = totals[0] ?? { total: 0, scheduled: 0, today: 0, completed: 0 };
  const data: MeetingRow[] = meetingRows;

  const organizerOptions = employees.map((e) => ({
    id: e.id,
    name: e.name,
    email: e.email,
  }));

  return (
    <div className="enter-up space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1
            tabIndex={-1}
            className="text-2xl font-semibold tracking-tight focus:outline-none"
          >
            Meetings
          </h1>
          <p className="text-sm text-muted-foreground">
            Schedule meetings with a location or video link and track their status.
          </p>
        </div>
        {canCreate && <MeetingNewButton organizerOptions={organizerOptions} />}
      </div>

      <div className="stagger grid gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total meetings"
          value={String(counts.total ?? 0)}
          description="All time, any status"
          icon={CalendarPlus}
        />
        <StatCard
          title="Scheduled"
          value={String(counts.scheduled ?? 0)}
          description="Active meetings"
          icon={CalendarRange}
        />
        <StatCard
          title="Today"
          value={String(counts.today ?? 0)}
          description="Scheduled for today"
          icon={Users}
        />
        <StatCard
          title="Completed"
          value={String(counts.completed ?? 0)}
          description="Marked as completed"
          icon={CheckCircle2}
        />
      </div>

      <MeetingsDataTable
        rows={data}
        canUpdate={canUpdate}
        canDelete={canDelete}
        organizerOptions={organizerOptions}
      />
    </div>
  );
}

function todayISO(): string {
  const d = new Date();
  const tzOffset = d.getTimezoneOffset() * 60_000;
  return new Date(d.getTime() - tzOffset).toISOString().slice(0, 10);
}
