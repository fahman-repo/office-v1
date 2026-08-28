"use client";

import type { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { MoreHorizontal, ArrowUpRight, Check, X, Ban, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatDate, formatCurrency } from "@/lib/format";

export type BusinessTripStatus =
  | "draft"
  | "pending_manager"
  | "pending_hr"
  | "approved"
  | "rejected"
  | "cancelled";

export type BusinessTripRow = {
  id: string;
  employeeId: string;
  destination: string;
  purpose: string;
  startDate: Date | string;
  endDate: Date | string;
  estimatedBudget: number;
  currency: string;
  transportType: string;
  accommodation: string;
  cashAdvanceRequested: boolean;
  cashAdvanceAmount: number | null;
  notes: string | null;
  status: BusinessTripStatus | string;
  managerDecisionBy: string | null;
  managerDecisionAt: Date | string | null;
  managerComment: string | null;
  hrDecisionBy: string | null;
  hrDecisionAt: Date | string | null;
  hrComment: string | null;
  cancelledAt: Date | string | null;
  cancellationReason: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
  employeeFirstName: string | null;
  employeeLastName: string | null;
  employeeEmail: string | null;
  managerName: string | null;
  hrName: string | null;
};

const statusVariant: Record<
  string,
  "success" | "warning" | "secondary" | "destructive" | "info" | "outline"
> = {
  draft: "outline",
  pending_manager: "warning",
  pending_hr: "info",
  approved: "success",
  rejected: "destructive",
  cancelled: "secondary",
};

const statusLabel: Record<string, string> = {
  draft: "Draft",
  pending_manager: "Pending manager",
  pending_hr: "Pending HR",
  approved: "Approved",
  rejected: "Rejected",
  cancelled: "Cancelled",
};

function dayCount(start: Date | string, end: Date | string): number {
  const s = new Date(start);
  const e = new Date(end);
  const ms = e.getTime() - s.getTime();
  return Math.max(1, Math.round(ms / (24 * 60 * 60 * 1000)) + 1);
}

function requesterName(row: BusinessTripRow): string {
  if (row.employeeFirstName && row.employeeLastName) {
    return `${row.employeeFirstName} ${row.employeeLastName}`;
  }
  return "—";
}

async function decide(
  id: string,
  action: "decide_manager" | "decide_hr",
  decision: "approved" | "rejected",
  destination: string,
) {
  try {
    const res = await fetch(`/api/business-trips/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action, decision }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error ?? "Request failed");
    }
    toast.success(
      decision === "approved" ? "Trip approved" : "Trip rejected",
      { description: destination },
    );
    if (typeof window !== "undefined") window.location.reload();
  } catch (err) {
    toast.error("Could not record decision", {
      description: err instanceof Error ? err.message : "Unknown error",
    });
  }
}

async function cancelTrip(id: string, destination: string) {
  const reason = window.prompt(
    `Cancel the trip to ${destination}? Provide a reason:`,
  );
  if (!reason) return;
  try {
    const res = await fetch(`/api/business-trips/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "cancel", reason }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error ?? "Request failed");
    }
    toast.success("Trip cancelled", { description: destination });
    if (typeof window !== "undefined") window.location.reload();
  } catch (err) {
    toast.error("Could not cancel trip", {
      description: err instanceof Error ? err.message : "Unknown error",
    });
  }
}

async function deleteTrip(id: string, destination: string) {
  const ok = window.confirm(
    `Permanently delete the trip to ${destination}? This cannot be undone.`,
  );
  if (!ok) return;
  try {
    const res = await fetch(`/api/business-trips/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error ?? "Request failed");
    }
    toast.success("Trip deleted", { description: destination });
    if (typeof window !== "undefined") window.location.reload();
  } catch (err) {
    toast.error("Could not delete trip", {
      description: err instanceof Error ? err.message : "Unknown error",
    });
  }
}

export function createBusinessTripColumns({
  canUpdate,
  canDelete,
}: {
  canUpdate: boolean;
  canDelete: boolean;
}): ColumnDef<BusinessTripRow>[] {
  return [
  {
    accessorKey: "employeeFirstName",
    id: "requester",
    header: "Requester",
    cell: ({ row }) => {
      const t = row.original;
      return (
        <Link
          href={`/dashboard/business-trips/${t.id}`}
          className="group flex flex-col"
        >
          <span className="truncate font-medium group-hover:underline">
            {requesterName(t)}
          </span>
          <span className="truncate text-xs text-muted-foreground">
            {t.employeeEmail ?? "—"}
          </span>
        </Link>
      );
    },
  },
  {
    accessorKey: "destination",
    header: "Destination",
    cell: ({ row }) => {
      const t = row.original;
      return (
        <div className="flex max-w-xs flex-col">
          <span className="truncate font-medium">{t.destination}</span>
          <span className="truncate text-xs text-muted-foreground">
            {t.purpose}
          </span>
        </div>
      );
    },
  },
  {
    id: "dates",
    header: "Dates",
    cell: ({ row }) => {
      const t = row.original;
      const days = dayCount(t.startDate, t.endDate);
      return (
        <div className="flex flex-col">
          <span className="font-medium">
            {formatDate(t.startDate)} → {formatDate(t.endDate)}
          </span>
          <span className="text-xs text-muted-foreground">
            {days} {days === 1 ? "day" : "days"}
          </span>
        </div>
      );
    },
  },
  {
    accessorKey: "estimatedBudget",
    header: "Budget",
    cell: ({ row }) => (
      <span className="font-medium">
        {formatCurrency(row.original.estimatedBudget, row.original.currency)}
      </span>
    ),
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
  {
    accessorKey: "managerName",
    header: "Manager",
    cell: ({ row }) =>
      row.original.managerName ? (
        <div className="flex flex-col">
          <span>{row.original.managerName}</span>
          {row.original.managerDecisionAt && (
            <span className="text-xs text-muted-foreground">
              {formatDate(row.original.managerDecisionAt)}
            </span>
          )}
        </div>
      ) : (
        <span className="text-muted-foreground">—</span>
      ),
  },
  {
    accessorKey: "hrName",
    header: "HR",
    cell: ({ row }) =>
      row.original.hrName ? (
        <div className="flex flex-col">
          <span>{row.original.hrName}</span>
          {row.original.hrDecisionAt && (
            <span className="text-xs text-muted-foreground">
              {formatDate(row.original.hrDecisionAt)}
            </span>
          )}
        </div>
      ) : (
        <span className="text-muted-foreground">—</span>
      ),
  },
  {
    id: "actions",
    cell: ({ row }) => {
      const t = row.original;
      const destination = t.destination;
      const status = t.status;
      const isPendingManager = status === "pending_manager";
      const isPendingHr = status === "pending_hr";
      const isDraft = status === "draft";
      const isTerminal =
        status === "approved" || status === "rejected" || status === "cancelled";
      const showManagerActions = canUpdate && isPendingManager;
      const showHrActions = canUpdate && isPendingHr;
      const showCancel = canUpdate && !isTerminal && !isDraft;
      const showDelete = canDelete && (isDraft || isTerminal);
      if (!canUpdate && !canDelete) return null;
      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="relative size-8 after:absolute after:-inset-2 after:content-['']"
              aria-label={`Open menu for trip to ${destination}`}
            >
              <MoreHorizontal aria-hidden="true" className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem asChild>
              <Link href={`/dashboard/business-trips/${t.id}`}>
                <ArrowUpRight aria-hidden="true" className="size-3.5" />
                View details
              </Link>
            </DropdownMenuItem>
            {showManagerActions && (
              <>
                <DropdownMenuItem onClick={() => decide(t.id, "decide_manager", "approved", destination)}>
                  <Check aria-hidden="true" className="size-3.5" />
                  Approve as manager
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onClick={() => decide(t.id, "decide_manager", "rejected", destination)}
                >
                  <X aria-hidden="true" className="size-3.5" />
                  Reject as manager
                </DropdownMenuItem>
              </>
            )}
            {showHrActions && (
              <>
                <DropdownMenuItem onClick={() => decide(t.id, "decide_hr", "approved", destination)}>
                  <Check aria-hidden="true" className="size-3.5" />
                  Approve as HR
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onClick={() => decide(t.id, "decide_hr", "rejected", destination)}
                >
                  <X aria-hidden="true" className="size-3.5" />
                  Reject as HR
                </DropdownMenuItem>
              </>
            )}
            {showCancel && (
              <DropdownMenuItem onClick={() => cancelTrip(t.id, destination)}>
                <Ban aria-hidden="true" className="size-3.5" />
                Cancel request
              </DropdownMenuItem>
            )}
            {showDelete && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onClick={() => deleteTrip(t.id, destination)}
                >
                  <Trash2 aria-hidden="true" className="size-3.5" />
                  Delete
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      );
    },
  },
];
}

// Backwards-compatible alias. New consumers should use `createBusinessTripColumns`.
export const businessTripColumns: ColumnDef<BusinessTripRow>[] = createBusinessTripColumns({
  canUpdate: true,
  canDelete: true,
});
