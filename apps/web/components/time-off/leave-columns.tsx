"use client";

import type { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { formatDate, formatRelativeTime } from "@/lib/format";
import { RequestStatusBadge } from "./request-status-badge";

export type LeaveRow = {
  id: string;
  employeeId: string;
  employeeName: string;
  leaveType: string;
  startDate: Date | string;
  endDate: Date | string;
  days: number;
  reason: string | null;
  status: string;
  createdAt: Date | string;
  href: string;
};

export const leaveColumns: ColumnDef<LeaveRow>[] = [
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
    id: "period",
    header: "Period",
    cell: ({ row }) => (
      <div className="flex flex-col">
        <span>
          {formatDate(row.original.startDate)} – {formatDate(row.original.endDate)}
        </span>
        <span className="text-xs text-muted-foreground">{row.original.days} day(s)</span>
      </div>
    ),
  },
  {
    accessorKey: "leaveType",
    header: "Type",
    cell: ({ row }) => <span className="capitalize">{row.original.leaveType}</span>,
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
