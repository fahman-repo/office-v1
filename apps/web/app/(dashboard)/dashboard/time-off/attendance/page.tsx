import type { Metadata } from "next";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { Clock, LogIn, LogOut } from "lucide-react";
import { db, schema } from "@/lib/db";
import { getCurrentEmployee, getCurrentUser } from "@/lib/session";
import { isAdmin } from "@/lib/time-off/permissions";
import { DataTable } from "@/components/data-table/data-table";
import { StatCard } from "@/components/dashboard/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  attendanceColumns,
  type AttendanceRow,
} from "@/components/time-off/attendance-columns";
import { ClockButtons } from "@/components/time-off/clock-buttons";
import { formatDate } from "@/lib/format";

function formatTime(value: Date | string | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Attendance",
  description: "Clock in and out, and review your recent attendance.",
};

function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function startOfDayNDaysAgo(n: number): Date {
  const d = startOfToday();
  d.setDate(d.getDate() - n);
  return d;
}

export default async function AttendancePage() {
  const actor = await getCurrentUser();
  const me = await getCurrentEmployee(actor);

  if (!me) {
    return (
      <div className="enter-up mx-auto max-w-2xl space-y-4">
        <h1 className="text-2xl font-semibold tracking-tight">Attendance</h1>
        <div className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
          {isAdmin(actor)
            ? "Admin account isn't linked to an employee record. Use a real employee account to clock in."
            : "No employee profile linked to this account."}
        </div>
      </div>
    );
  }

  const today = startOfToday();
  const fourteenDaysAgo = startOfDayNDaysAgo(13);

  const [todayRow, recent, totals] = await Promise.all([
    db
      .select()
      .from(schema.attendanceLogs)
      .where(
        and(
          eq(schema.attendanceLogs.employeeId, me.id),
          eq(schema.attendanceLogs.workDate, today),
        ),
      )
      .get(),
    db
      .select({
        id: schema.attendanceLogs.id,
        employeeId: schema.attendanceLogs.employeeId,
        employeeName: schema.employees.firstName,
        workDate: schema.attendanceLogs.workDate,
        clockIn: schema.attendanceLogs.clockIn,
        clockOut: schema.attendanceLogs.clockOut,
        workedMinutes: schema.attendanceLogs.workedMinutes,
        source: schema.attendanceLogs.source,
      })
      .from(schema.attendanceLogs)
      .innerJoin(
        schema.employees,
        eq(schema.employees.id, schema.attendanceLogs.employeeId),
      )
      .where(
        and(
          eq(schema.attendanceLogs.employeeId, me.id),
          gte(schema.attendanceLogs.workDate, fourteenDaysAgo),
        ),
      )
      .orderBy(desc(schema.attendanceLogs.workDate)),
    db
      .select({
        days: sql<number>`COUNT(*)`,
        minutes: sql<number>`COALESCE(SUM(${schema.attendanceLogs.workedMinutes}), 0)`,
      })
      .from(schema.attendanceLogs)
      .where(
        and(
          eq(schema.attendanceLogs.employeeId, me.id),
          gte(schema.attendanceLogs.workDate, fourteenDaysAgo),
        ),
      ),
  ]);

  const todayLogged: boolean = todayRow != null && todayRow.clockIn != null;
  const todayCompleted: boolean = todayRow?.clockOut != null;

  const rows: AttendanceRow[] = recent.map((r) => ({
    id: r.id,
    employeeId: r.employeeId,
    employeeName: r.employeeName,
    workDate: r.workDate,
    clockIn: r.clockIn,
    clockOut: r.clockOut,
    workedMinutes: r.workedMinutes,
    source: r.source,
  }));

  const totalHours = (totals[0]?.minutes ?? 0) / 60;

  return (
    <div className="enter-up space-y-4">
      <div>
        <h1
          tabIndex={-1}
          className="text-2xl font-semibold tracking-tight focus:outline-none"
        >
          Attendance
        </h1>
        <p className="text-sm text-muted-foreground">
          Clock in when you start your day, clock out when you finish.
        </p>
      </div>

      <div className="stagger grid gap-3 sm:gap-4 sm:grid-cols-3">
        <StatCard
          title="Today"
          value={
            todayCompleted
              ? "Completed"
              : todayLogged
                ? "Clocked in"
                : "Not started"
          }
          description={formatDate(today)}
          icon={Clock}
        />
        <StatCard
          title="Days logged (14d)"
          value={String(totals[0]?.days ?? 0)}
          description="Days with a clock-in"
          icon={LogIn}
        />
        <StatCard
          title="Hours (14d)"
          value={totalHours.toFixed(1)}
          description="Sum of worked hours"
          icon={LogOut}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Today</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground">
                Clocked in
              </p>
              <p className="mt-1 text-sm">{formatTime(todayRow?.clockIn ?? null)}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground">
                Clocked out
              </p>
              <p className="mt-1 text-sm">{formatTime(todayRow?.clockOut ?? null)}</p>
            </div>
          </div>
          <ClockButtons
            canClockIn={!todayLogged}
            canClockOut={todayLogged && !todayCompleted}
          />
        </CardContent>
      </Card>

      <DataTable
        columns={attendanceColumns}
        data={rows}
        searchKey="workDate"
        searchPlaceholder="Search by date…"
        caption="Last 14 days, newest first."
        columnLabels={{
          employeeName: "Employee",
          workDate: "Date",
          clockIn: "In",
          clockOut: "Out",
          workedMinutes: "Worked",
          source: "Source",
        }}
        emptyState={{
          title: "No attendance yet",
          description: "Clock in today to start your record.",
        }}
      />
    </div>
  );
}
