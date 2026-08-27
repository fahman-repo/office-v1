"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { formatDate, formatRelativeTime } from "@/lib/format";

export type AttendanceRow = {
  id: string;
  employeeId: string;
  employeeName: string;
  workDate: Date | string;
  clockIn: Date | string | null;
  clockOut: Date | string | null;
  workedMinutes: number | null;
  source: string;
};

function formatTime(d: Date | string | null): string {
  if (!d) return "—";
  const date = new Date(d);
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatWorked(min: number | null): string {
  if (min == null) return "—";
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

export const attendanceColumns: ColumnDef<AttendanceRow>[] = [
  {
    accessorKey: "employeeName",
    header: "Employee",
  },
  {
    accessorKey: "workDate",
    header: "Date",
    cell: ({ row }) => formatDate(row.original.workDate),
  },
  {
    accessorKey: "clockIn",
    header: "Clock in",
    cell: ({ row }) => formatTime(row.original.clockIn),
  },
  {
    accessorKey: "clockOut",
    header: "Clock out",
    cell: ({ row }) => formatTime(row.original.clockOut),
  },
  {
    accessorKey: "workedMinutes",
    header: "Worked",
    cell: ({ row }) => formatWorked(row.original.workedMinutes),
  },
  {
    accessorKey: "source",
    header: "Source",
    cell: ({ row }) => (
      <span className="text-xs capitalize text-muted-foreground">
        {row.original.source.replace("_", " ")}
      </span>
    ),
  },
];
