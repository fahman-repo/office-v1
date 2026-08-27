"use client";

import type { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { formatDate, formatCurrency } from "@/lib/format";
import { Badge } from "@/components/ui/badge";

export type BenefitEnrollmentRow = {
  id: string;
  employeeId: string;
  planId: string;
  tierId: string;
  status: string;
  effectiveDate: Date | string;
  endDate: Date | string | null;
  monthlyPremium: number;
  currency: string;
  notes: string | null;
  decidedAt: Date | string | null;
  decisionNote: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
  employeeFirstName: string | null;
  employeeLastName: string | null;
  employeeEmail: string | null;
  planName: string | null;
  planCode: string | null;
  planCategory: string | null;
  tierName: string | null;
  dependentCount: number;
  claimCount: number;
};

const statusVariant: Record<
  string,
  "success" | "warning" | "secondary" | "destructive" | "info" | "outline"
> = {
  pending: "warning",
  active: "success",
  ended: "secondary",
  cancelled: "destructive",
};

const statusLabel: Record<string, string> = {
  pending: "Pending",
  active: "Active",
  ended: "Ended",
  cancelled: "Cancelled",
};

function employeeName(row: BenefitEnrollmentRow): string {
  if (row.employeeFirstName && row.employeeLastName) {
    return `${row.employeeFirstName} ${row.employeeLastName}`;
  }
  return "—";
}

export const benefitEnrollmentColumns: ColumnDef<BenefitEnrollmentRow>[] = [
  {
    id: "employee",
    accessorFn: (r) => employeeName(r),
    header: "Employee",
    cell: ({ row }) => {
      const r = row.original;
      return (
        <Link
          href={`/dashboard/benefits/enrollments/${r.id}`}
          className="group flex flex-col"
        >
          <span className="truncate font-medium group-hover:underline">
            {employeeName(r)}
          </span>
          <span className="truncate text-xs text-muted-foreground">
            {r.employeeEmail ?? "—"}
          </span>
        </Link>
      );
    },
  },
  {
    id: "plan",
    header: "Plan",
    cell: ({ row }) => {
      const r = row.original;
      return (
        <div className="flex max-w-xs flex-col">
          <span className="truncate font-medium">{r.planName ?? "—"}</span>
          <span className="truncate text-xs text-muted-foreground">
            {r.planCode ?? "—"} · {r.tierName ?? "—"}
          </span>
        </div>
      );
    },
  },
  {
    id: "premium",
    header: "Monthly premium",
    cell: ({ row }) => (
      <span className="font-medium">
        {formatCurrency(row.original.monthlyPremium, row.original.currency)}
      </span>
    ),
  },
  {
    id: "coverage",
    header: "Coverage",
    cell: ({ row }) => {
      const r = row.original;
      return (
        <div className="flex flex-col">
          <span className="text-sm">
            {formatDate(r.effectiveDate)} →{" "}
            {r.endDate ? formatDate(r.endDate) : "open"}
          </span>
          <span className="text-xs text-muted-foreground">
            {r.dependentCount} dependent{r.dependentCount === 1 ? "" : "s"} ·{" "}
            {r.claimCount} claim{r.claimCount === 1 ? "" : "s"}
          </span>
        </div>
      );
    },
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => (
      <Badge
        variant={statusVariant[row.original.status] ?? "secondary"}
        className="capitalize"
      >
        {statusLabel[row.original.status] ?? row.original.status}
      </Badge>
    ),
  },
];
