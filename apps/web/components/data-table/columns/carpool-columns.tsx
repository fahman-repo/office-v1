"use client";

import type { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { MoreHorizontal, ArrowUpRight, Ban, Trash2 } from "lucide-react";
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
import { formatDate, formatDateTime } from "@/lib/format";

export type CarpoolRow = {
  id: string;
  requesterId: string;
  purpose: string;
  customPurpose: string | null;
  pickupLocation: string;
  dropoffLocation: string;
  pickupAt: Date | string;
  passengerCount: number;
  mode: "with_driver" | "self_drive" | "ride_hailing" | string;
  fallbackToRideHailing: boolean;
  estimatedRideHailingCost: number | null;
  currency: string;
  driverLicenseNumber: string | null;
  notes: string | null;
  status: string;
  assignedCarId: string | null;
  assignedDriverId: string | null;
  assignedCarPlate: string | null;
  assignedCarName: string | null;
  assignedDriverName: string | null;
  dispatchedAt: Date | string | null;
  dispatchedById: string | null;
  completedAt: Date | string | null;
  actualReturnAt: Date | string | null;
  completionNotes: string | null;
  managerDecisionBy: string | null;
  managerDecisionAt: Date | string | null;
  managerComment: string | null;
  opsDecisionBy: string | null;
  opsDecisionAt: Date | string | null;
  opsComment: string | null;
  cancelledAt: Date | string | null;
  cancellationReason: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
  requesterFirstName: string | null;
  requesterLastName: string | null;
  requesterEmail: string | null;
  managerName: string | null;
  opsName: string | null;
};

const statusVariant: Record<
  string,
  "success" | "warning" | "secondary" | "destructive" | "info" | "outline"
> = {
  draft: "outline",
  pending_manager: "warning",
  pending_ops: "info",
  approved: "success",
  rejected: "destructive",
  cancelled: "secondary",
  dispatched: "info",
  completed: "success",
};

const statusLabel: Record<string, string> = {
  draft: "Draft",
  pending_manager: "Pending manager",
  pending_ops: "Pending Ops",
  approved: "Approved",
  rejected: "Rejected",
  cancelled: "Cancelled",
  dispatched: "Dispatched",
  completed: "Completed",
};

const modeLabel: Record<string, string> = {
  with_driver: "With driver",
  self_drive: "Self-drive",
  ride_hailing: "Ride-hailing",
};

const purposeLabel: Record<string, string> = {
  client_visit: "Client visit",
  office_errand: "Office errand",
  airport_transfer: "Airport transfer",
  event: "Event",
  other: "Other",
};

function requesterName(row: CarpoolRow): string {
  if (row.requesterFirstName && row.requesterLastName) {
    return `${row.requesterFirstName} ${row.requesterLastName}`;
  }
  return "—";
}

function displayPurpose(row: CarpoolRow): string {
  if (row.purpose === "other" && row.customPurpose) {
    return `Other — ${row.customPurpose}`;
  }
  return purposeLabel[row.purpose] ?? row.purpose;
}

async function cancelRequest(id: string, summary: string) {
  const reason = window.prompt(
    `Cancel the carpool request (${summary})? Provide a reason:`,
  );
  if (!reason) return;
  try {
    const res = await fetch(`/api/carpool/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "cancel", reason }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error ?? "Request failed");
    }
    toast.success("Carpool request cancelled", { description: summary });
    if (typeof window !== "undefined") window.location.reload();
  } catch (err) {
    toast.error("Could not cancel request", {
      description: err instanceof Error ? err.message : "Unknown error",
    });
  }
}

async function deleteRequest(id: string, summary: string) {
  const ok = window.confirm(
    `Permanently delete this carpool request (${summary})? This cannot be undone.`,
  );
  if (!ok) return;
  try {
    const res = await fetch(`/api/carpool/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error ?? "Request failed");
    }
    toast.success("Carpool request deleted", { description: summary });
    if (typeof window !== "undefined") window.location.reload();
  } catch (err) {
    toast.error("Could not delete request", {
      description: err instanceof Error ? err.message : "Unknown error",
    });
  }
}

export function createCarpoolColumns({
  canUpdate,
  canDelete,
}: {
  canUpdate: boolean;
  canDelete: boolean;
}): ColumnDef<CarpoolRow>[] {
  return [
  {
    id: "requester",
    header: "Requester",
    cell: ({ row }) => {
      const r = row.original;
      return (
        <Link
          href={`/dashboard/carpool/${r.id}`}
          className="group flex flex-col"
        >
          <span className="truncate font-medium group-hover:underline">
            {requesterName(r)}
          </span>
          <span className="truncate text-xs text-muted-foreground">
            {r.requesterEmail ?? "—"}
          </span>
        </Link>
      );
    },
  },
  {
    id: "pickupLocation",
    accessorKey: "pickupLocation",
    header: "Trip",
    cell: ({ row }) => {
      const r = row.original;
      return (
        <div className="flex max-w-xs flex-col">
          <span className="truncate font-medium">{displayPurpose(r)}</span>
          <span className="truncate text-xs text-muted-foreground">
            {r.pickupLocation} → {r.dropoffLocation}
          </span>
        </div>
      );
    },
  },
  {
    accessorKey: "pickupAt",
    header: "Pickup",
    cell: ({ row }) => {
      const r = row.original;
      return (
        <div className="flex flex-col">
          <span className="font-medium">{formatDate(r.pickupAt)}</span>
          <span className="text-xs text-muted-foreground">
            {formatDateTime(r.pickupAt).split(", ")[1] ?? ""}
            {r.passengerCount > 1 && ` · ${r.passengerCount} pax`}
          </span>
        </div>
      );
    },
  },
  {
    accessorKey: "mode",
    header: "Mode",
    cell: ({ row }) => {
      const r = row.original;
      return (
        <div className="flex flex-col gap-1">
          <Badge variant="outline" className="w-fit">
            {modeLabel[r.mode] ?? r.mode}
          </Badge>
          {r.fallbackToRideHailing && (
            <Badge variant="secondary" className="w-fit">
              + Ride-hail fallback
            </Badge>
          )}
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
  {
    id: "assignment",
    header: "Assignment",
    cell: ({ row }) => {
      const r = row.original;
      if (r.assignedCarPlate) {
        return (
          <div className="flex flex-col">
            <span className="font-medium">{r.assignedCarPlate}</span>
            <span className="text-xs text-muted-foreground">
              {r.assignedDriverName ?? "Self-drive"}
            </span>
          </div>
        );
      }
      if (r.status === "approved") {
        return <span className="text-muted-foreground">Awaiting dispatch</span>;
      }
      return <span className="text-muted-foreground">—</span>;
    },
  },
  {
    id: "actions",
    cell: ({ row }) => {
      const r = row.original;
      const summary = `${requesterName(r)} · ${formatDate(r.pickupAt)}`;
      const isDraft = r.status === "draft";
      const isTerminal =
        r.status === "rejected" || r.status === "cancelled";
      const cancellable = !isDraft && !isTerminal && r.status !== "dispatched" && r.status !== "completed";
      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="relative size-8 after:absolute after:-inset-2 after:content-['']"
              aria-label={`Open menu for carpool request`}
            >
              <MoreHorizontal aria-hidden="true" className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem asChild>
              <Link href={`/dashboard/carpool/${r.id}`}>
                <ArrowUpRight aria-hidden="true" className="size-3.5" />
                View details
              </Link>
            </DropdownMenuItem>
            {canUpdate && cancellable && (
              <DropdownMenuItem onClick={() => cancelRequest(r.id, summary)}>
                <Ban aria-hidden="true" className="size-3.5" />
                Cancel request
              </DropdownMenuItem>
            )}
            {canDelete && (isDraft || isTerminal) && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onClick={() => deleteRequest(r.id, summary)}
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
