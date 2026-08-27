"use client";

import type { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { formatDate, formatRelativeTime } from "@/lib/format";
import { RequestStatusBadge } from "./request-status-badge";
import { minutesToHHMM } from "@/lib/time-off/derive-day-status";

export type PermitRow = {
  id: string;
  employeeId: string;
  employeeName: string;
  permitDate: Date | string;
  type: string;
  reason: string | null;
  startMinutes: number | null;
  endMinutes: number | null;
  status: string;
  createdAt: Date | string;
  href: string;
};

export const permitColumns: ColumnDef<PermitRow>[] = [
  {
    accessorKey: "employeeName",
    header: "Employee",
    cell: ({ row }) => (
      <Link href={row.original.href} className="font-medium hover:underline">
        {row.original.employeeName}
      </Link>
    ),
  },
  {
    accessorKey: "permitDate",
    header: "Date",
    cell: ({ row }) => formatDate(row.original.permitDate),
  },
  {
    accessorKey: "type",
    header: "Type",
    cell: ({ row }) => (
      <span className="capitalize">
        {row.original.type.replace("_", " ")}
      </span>
    ),
  },
  {
    id: "time",
    header: "Time",
    cell: ({ row }) => {
      const { startMinutes, endMinutes } = row.original;
      if (startMinutes == null && endMinutes == null) return "All day";
      return `${minutesToHHMM(startMinutes)} – ${minutesToHHMM(endMinutes)}`;
    },
  },
  {
    accessorKey: "reason",
    header: "Reason",
    cell: ({ row }) => row.original.reason ?? <span className="text-muted-foreground">—</span>,
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => <RequestStatusBadge status={row.original.status} />,
  },
  {
    accessorKey: "createdAt",
    header: "Submitted",
    cell: ({ row }) => (
      <span className="text-muted-foreground text-xs">
        {formatRelativeTime(row.original.createdAt)}
      </span>
    ),
  },
];
