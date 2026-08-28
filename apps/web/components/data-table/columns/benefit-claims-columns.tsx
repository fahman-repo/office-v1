"use client";

import type { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { MoreHorizontal, Check, X, Trash2, Send } from "lucide-react";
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
import { formatDate, formatCurrency, formatRelativeTime } from "@/lib/format";

export type BenefitClaimRow = {
  id: string;
  enrollmentId: string;
  employeeId: string;
  category: string;
  serviceDate: Date | string;
  providerName: string;
  diagnosisCode: string | null;
  description: string | null;
  amount: number;
  currency: string;
  status: string;
  managerDecisionBy: string | null;
  managerDecisionAt: Date | string | null;
  managerComment: string | null;
  hrDecisionBy: string | null;
  hrDecisionAt: Date | string | null;
  hrComment: string | null;
  paidAt: Date | string | null;
  paidBy: string | null;
  paymentReference: string | null;
  cancelledAt: Date | string | null;
  cancellationReason: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
  employeeFirstName: string | null;
  employeeLastName: string | null;
  employeeEmail: string | null;
  planName: string | null;
  planCode: string | null;
  tierName: string | null;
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
  paid: "success",
  cancelled: "secondary",
};

const statusLabel: Record<string, string> = {
  draft: "Draft",
  pending_manager: "Pending manager",
  pending_hr: "Pending HR",
  approved: "Approved",
  rejected: "Rejected",
  paid: "Paid",
  cancelled: "Cancelled",
};

const categoryLabel: Record<string, string> = {
  medical: "Medical",
  dental: "Dental",
  vision: "Vision",
  pharmacy: "Pharmacy",
  wellness: "Wellness",
  other: "Other",
};

function requesterName(row: BenefitClaimRow): string {
  if (row.employeeFirstName && row.employeeLastName) {
    return `${row.employeeFirstName} ${row.employeeLastName}`;
  }
  return "—";
}

async function submitClaim(id: string, provider: string) {
  try {
    const res = await fetch(`/api/benefits/claims/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "submit" }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error ?? "Request failed");
    }
    toast.success("Claim submitted", { description: provider });
    if (typeof window !== "undefined") window.location.reload();
  } catch (err) {
    toast.error("Could not submit claim", {
      description: err instanceof Error ? err.message : "Unknown error",
    });
  }
}

async function decide(
  id: string,
  action: "decide_manager" | "decide_hr",
  decision: "approved" | "rejected",
  provider: string,
) {
  try {
    const res = await fetch(`/api/benefits/claims/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action, decision }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error ?? "Request failed");
    }
    toast.success(
      decision === "approved" ? "Claim approved" : "Claim rejected",
      { description: provider },
    );
    if (typeof window !== "undefined") window.location.reload();
  } catch (err) {
    toast.error("Could not record decision", {
      description: err instanceof Error ? err.message : "Unknown error",
    });
  }
}

async function deleteClaim(id: string, provider: string) {
  const ok = window.confirm(
    `Permanently delete the claim for ${provider}? This cannot be undone.`,
  );
  if (!ok) return;
  try {
    const res = await fetch(`/api/benefits/claims/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error ?? "Request failed");
    }
    toast.success("Claim deleted", { description: provider });
    if (typeof window !== "undefined") window.location.reload();
  } catch (err) {
    toast.error("Could not delete claim", {
      description: err instanceof Error ? err.message : "Unknown error",
    });
  }
}

export function createBenefitClaimColumns({
  canUpdate,
  canDelete,
}: {
  canUpdate: boolean;
  canDelete: boolean;
}): ColumnDef<BenefitClaimRow>[] {
  return [
  {
    id: "requester",
    header: "Employee",
    cell: ({ row }) => {
      const r = row.original;
      return (
        <Link
          href={`/dashboard/benefits/claims/${r.id}`}
          className="group flex flex-col"
        >
          <span className="truncate font-medium group-hover:underline">
            {requesterName(r)}
          </span>
          <span className="truncate text-xs text-muted-foreground">
            {r.employeeEmail ?? "—"}
          </span>
        </Link>
      );
    },
  },
  {
    id: "service",
    header: "Service",
    cell: ({ row }) => {
      const r = row.original;
      return (
        <div className="flex max-w-xs flex-col">
          <span className="truncate font-medium">{r.providerName}</span>
          <span className="truncate text-xs text-muted-foreground">
            {categoryLabel[r.category] ?? r.category} · {formatDate(r.serviceDate)}
          </span>
        </div>
      );
    },
  },
  {
    accessorKey: "amount",
    header: "Amount",
    cell: ({ row }) => (
      <span className="font-medium">
        {formatCurrency(row.original.amount, row.original.currency)}
      </span>
    ),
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
            {r.tierName ?? "—"}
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
  {
    id: "submitted",
    header: "Submitted",
    cell: ({ row }) => (
      <span className="text-xs text-muted-foreground">
        {formatRelativeTime(row.original.createdAt)}
      </span>
    ),
  },
  {
    id: "actions",
    header: "",
    cell: ({ row }) => {
      const r = row.original;
      const showSubmit = canUpdate && r.status === "draft";
      const showManagerActions = canUpdate && r.status === "pending_manager";
      const showHrActions = canUpdate && r.status === "pending_hr";
      const showDelete = canDelete && (r.status === "draft" || r.status === "cancelled" || r.status === "rejected");
      if (!canUpdate && !canDelete) return null;
      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Claim actions">
              <MoreHorizontal aria-hidden="true" className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem asChild>
              <Link href={`/dashboard/benefits/claims/${r.id}`}>View detail</Link>
            </DropdownMenuItem>
            {showSubmit ? (
              <DropdownMenuItem onSelect={() => submitClaim(r.id, r.providerName)}>
                <Send aria-hidden="true" className="size-4" />
                Submit for approval
              </DropdownMenuItem>
            ) : null}
            {showManagerActions ? (
              <>
                <DropdownMenuItem
                  onSelect={() => decide(r.id, "decide_manager", "approved", r.providerName)}
                >
                  <Check aria-hidden="true" className="size-4" />
                  Approve (manager)
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => decide(r.id, "decide_manager", "rejected", r.providerName)}
                  className="text-destructive focus:text-destructive"
                >
                  <X aria-hidden="true" className="size-4" />
                  Reject (manager)
                </DropdownMenuItem>
              </>
            ) : null}
            {showHrActions ? (
              <>
                <DropdownMenuItem
                  onSelect={() => decide(r.id, "decide_hr", "approved", r.providerName)}
                >
                  <Check aria-hidden="true" className="size-4" />
                  Approve (HR)
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => decide(r.id, "decide_hr", "rejected", r.providerName)}
                  className="text-destructive focus:text-destructive"
                >
                  <X aria-hidden="true" className="size-4" />
                  Reject (HR)
                </DropdownMenuItem>
              </>
            ) : null}
            {showDelete ? (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={() => deleteClaim(r.id, r.providerName)}
                  className="text-destructive focus:text-destructive"
                >
                  <Trash2 aria-hidden="true" className="size-4" />
                  Delete
                </DropdownMenuItem>
              </>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      );
    },
  },
];
}

// Backwards-compatible alias. New consumers should use `createBenefitClaimColumns`.
export const benefitClaimColumns: ColumnDef<BenefitClaimRow>[] = createBenefitClaimColumns({
  canUpdate: true,
  canDelete: true,
});
