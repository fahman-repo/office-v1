"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatCurrency } from "@/lib/format";

type LoanMarkPaidDialogProps = {
  loanId: string;
  installmentId: string;
  installmentNo: number;
  amount: number;
  currency: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function LoanMarkPaidDialog({
  loanId,
  installmentId,
  installmentNo,
  amount,
  currency,
  open,
  onOpenChange,
}: LoanMarkPaidDialogProps) {
  const router = useRouter();
  const [reference, setReference] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  async function handleConfirm() {
    if (!reference.trim()) {
      toast.error("A payment reference is required.", {
        description: "Add a payroll or bank reference for this installment.",
      });
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/loans/${loanId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "mark_paid",
          installmentId,
          paymentReference: reference.trim(),
          notes: notes.trim() || null,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Request failed");
      }
      toast.success("Installment marked as paid", {
        description: `Installment #${installmentNo} — ${formatCurrency(amount, currency)}`,
      });
      onOpenChange(false);
      setReference("");
      setNotes("");
      router.refresh();
      if (typeof window !== "undefined") window.location.reload();
    } catch (err) {
      toast.error("Could not mark installment", {
        description: err instanceof Error ? err.message : "Unknown error",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record installment payment</DialogTitle>
          <DialogDescription>
            Installment #{installmentNo} — {formatCurrency(amount, currency)}.
            Confirm it has been paid before marking it as received.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="mark-paid-reference">
              Payment reference <span className="ml-0.5 text-destructive">*</span>
            </Label>
            <Input
              id="mark-paid-reference"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="e.g. PAY-2026-0112"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="mark-paid-notes">Notes (optional)</Label>
            <textarea
              id="mark-paid-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              placeholder="Any detail on how this installment was paid"
              className="border-input bg-transparent placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 w-full rounded-md border px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-[3px]"
            />
          </div>
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={submitting}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleConfirm}
            disabled={submitting}
            aria-busy={submitting}
          >
            {submitting && <Spinner size="sm" />}
            {submitting ? "Saving…" : "Confirm payment"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}