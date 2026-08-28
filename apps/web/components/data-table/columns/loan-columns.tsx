"use client";

import type { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { MoreHorizontal, ArrowUpRight, Check, X, Ban, Trash2, CheckCheck } from "lucide-react";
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
import { formatCurrency } from "@/lib/format";
import {
  LOAN_STATUS_LABELS,
  LOAN_STATUS_VARIANTS,
} from "@/lib/loans/labels";

export type LoanStatus =
  | "pending_manager"
  | "pending_hr"
  | "approved"
  | "rejected"
  | "cancelled"
  | "completed";

export type EmployeeLoanRow = {
  id: string;
  employeeId: string;
  purpose: string;
  notes: string | null;
  principalAmount: number;
  annualInterestRate: number;
  termMonths: number;
  installmentAmount: number;
  disbursementDate: Date | string | null;
  currency: string;
  status: LoanStatus | string;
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
  paidCount: number;
  totalPaid: number;
};

function requesterName(row: EmployeeLoanRow): string {
  if (row.employeeFirstName && row.employeeLastName) {
    return `${row.employeeFirstName} ${row.employeeLastName}`;
  }
  return "—";
}

async function decide(
  id: string,
  action: "decide_manager" | "decide_hr",
  decision: "approved" | "rejected",
  purpose: string,
) {
  try {
    const res = await fetch(`/api/loans/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action, decision }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error ?? "Request failed");
    }
    toast.success(
      decision === "approved" ? "Loan approved" : "Loan rejected",
      { description: purpose },
    );
    if (typeof window !== "undefined") window.location.reload();
  } catch (err) {
    toast.error("Could not record decision", {
      description: err instanceof Error ? err.message : "Unknown error",
    });
  }
}

async function cancelLoan(id: string, purpose: string) {
  const reason = window.prompt(
    `Cancel the loan for "${purpose}"? Provide a reason:`,
  );
  if (!reason) return;
  try {
    const res = await fetch(`/api/loans/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "cancel", reason }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error ?? "Request failed");
    }
    toast.success("Loan cancelled", { description: purpose });
    if (typeof window !== "undefined") window.location.reload();
  } catch (err) {
    toast.error("Could not cancel loan", {
      description: err instanceof Error ? err.message : "Unknown error",
    });
  }
}

async function deleteLoan(id: string, purpose: string) {
  const ok = window.confirm(
    `Permanently delete the loan for "${purpose}"? This cannot be undone.`,
  );
  if (!ok) return;
  try {
    const res = await fetch(`/api/loans/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error ?? "Request failed");
    }
    toast.success("Loan deleted", { description: purpose });
    if (typeof window !== "undefined") window.location.reload();
  } catch (err) {
    toast.error("Could not delete loan", {
      description: err instanceof Error ? err.message : "Unknown error",
    });
  }
}

export function createLoanColumns({
  canUpdate,
  canDelete,
}: {
  canUpdate: boolean;
  canDelete: boolean;
}): ColumnDef<EmployeeLoanRow>[] {
  return [
  {
    accessorKey: "employeeFirstName",
    id: "employee",
    header: "Employee",
    cell: ({ row }) => {
      const t = row.original;
      return (
        <Link
          href={`/dashboard/loans/${t.id}`}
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
    accessorKey: "purpose",
    header: "Purpose",
    cell: ({ row }) => {
      const t = row.original;
      return (
        <div className="flex max-w-xs flex-col">
          <span className="truncate font-medium">{t.purpose}</span>
          <span className="truncate text-xs text-muted-foreground">
            {t.termMonths}-month term
          </span>
        </div>
      );
    },
  },
  {
    accessorKey: "principalAmount",
    header: "Principal",
    cell: ({ row }) => (
      <span className="font-medium">
        {formatCurrency(row.original.principalAmount, row.original.currency)}
      </span>
    ),
  },
  {
    id: "balance",
    header: "Balance",
    cell: ({ row }) => {
      const t = row.original;
      const balance = Math.max(0, t.principalAmount - t.totalPaid);
      return (
        <div className="flex flex-col">
          <span className="font-medium">
            {formatCurrency(balance, t.currency)}
          </span>
          <span className="text-xs text-muted-foreground">
            {t.paidCount}/{t.termMonths} installments
          </span>
        </div>
      );
    },
  },
  {
    accessorKey: "installmentAmount",
    header: "Installment",
    cell: ({ row }) => (
      <span className="font-medium">
        {formatCurrency(row.original.installmentAmount, row.original.currency)}
      </span>
    ),
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => (
      <Badge
        variant={LOAN_STATUS_VARIANTS[row.original.status] ?? "secondary"}
        className="capitalize"
      >
        {LOAN_STATUS_LABELS[row.original.status] ?? row.original.status}
      </Badge>
    ),
  },
  {
    accessorKey: "managerName",
    header: "Manager",
    cell: ({ row }) =>
      row.original.managerName ? (
        <span>{row.original.managerName}</span>
      ) : (
        <span className="text-muted-foreground">—</span>
      ),
  },
  {
    id: "actions",
    cell: ({ row }) => {
      const t = row.original;
      const purpose = t.purpose;
      const status = t.status;
      const isPendingManager = status === "pending_manager";
      const isPendingHr = status === "pending_hr";
      const isApproved = status === "approved";
      const showManagerActions = canUpdate && isPendingManager;
      const showHrActions = canUpdate && isPendingHr;
      const showCancel = canUpdate && (isPendingManager || isPendingHr);
      const showDelete = canDelete && !isApproved && status !== "pending_manager" && status !== "pending_hr" && status !== "completed";
      const hasActions = canUpdate || canDelete;
      if (!hasActions) return null;
      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="relative size-8 after:absolute after:-inset-2 after:content-['']"
              aria-label={`Open menu for loan "${purpose}"`}
            >
              <MoreHorizontal aria-hidden="true" className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem asChild>
              <Link href={`/dashboard/loans/${t.id}`}>
                <ArrowUpRight aria-hidden="true" className="size-3.5" />
                View details
              </Link>
            </DropdownMenuItem>
            {showManagerActions && (
              <>
                <DropdownMenuItem onClick={() => decide(t.id, "decide_manager", "approved", purpose)}>
                  <Check aria-hidden="true" className="size-3.5" />
                  Approve as manager
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onClick={() => decide(t.id, "decide_manager", "rejected", purpose)}
                >
                  <X aria-hidden="true" className="size-3.5" />
                  Reject as manager
                </DropdownMenuItem>
              </>
            )}
            {showHrActions && (
              <>
                <DropdownMenuItem onClick={() => decide(t.id, "decide_hr", "approved", purpose)}>
                  <Check aria-hidden="true" className="size-3.5" />
                  Approve as HR
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onClick={() => decide(t.id, "decide_hr", "rejected", purpose)}
                >
                  <X aria-hidden="true" className="size-3.5" />
                  Reject as HR
                </DropdownMenuItem>
              </>
            )}
            {canUpdate && isApproved && (
              <DropdownMenuItem asChild>
                <Link href={`/dashboard/loans/${t.id}?tab=repayments`}>
                  <CheckCheck aria-hidden="true" className="size-3.5" />
                  Record installment
                </Link>
              </DropdownMenuItem>
            )}
            {showCancel && (
              <DropdownMenuItem onClick={() => cancelLoan(t.id, purpose)}>
                <Ban aria-hidden="true" className="size-3.5" />
                Cancel loan
              </DropdownMenuItem>
            )}
            {showDelete && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onClick={() => deleteLoan(t.id, purpose)}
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

// Backwards-compatible alias: legacy static array used by older callers.
// New consumers should use `createLoanColumns({ canUpdate, canDelete })`.
export const loanColumns: ColumnDef<EmployeeLoanRow>[] = createLoanColumns({
  canUpdate: true,
  canDelete: true,
});