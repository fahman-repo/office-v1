"use client";

import * as React from "react";
import { DollarSign } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type Props = {
  claimId: string;
  providerName: string;
  amount: number;
  currency: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPaid?: () => void;
};

export function ClaimPayDialog({
  claimId,
  providerName,
  amount,
  currency,
  open,
  onOpenChange,
  onPaid,
}: Props) {
  const [paymentReference, setPaymentReference] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      const stamp = new Date()
        .toISOString()
        .replace(/[^0-9]/g, "")
        .slice(0, 14);
      setPaymentReference(`TX-${stamp}`);
    }
  }, [open]);

  async function handleConfirm() {
    if (!paymentReference.trim()) {
      toast.error("Payment reference is required");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/benefits/claims/${claimId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "pay",
          paymentReference: paymentReference.trim(),
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Request failed");
      }
      toast.success(`Paid claim for ${providerName}`, {
        description: paymentReference,
      });
      onOpenChange(false);
      onPaid?.();
    } catch (err) {
      toast.error("Could not mark claim as paid", {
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
          <DialogTitle>Mark claim as paid</DialogTitle>
          <DialogDescription>
            Confirms the approved claim for {providerName} has been settled
            outside the system. A payment reference is required for the audit
            trail.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <div className="rounded-md border bg-muted/40 p-3 text-sm">
            <span className="text-muted-foreground">Settlement amount</span>
            <div className="text-lg font-semibold">
              {new Intl.NumberFormat("en-US", {
                style: "currency",
                currency,
              }).format(amount)}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="claim-pay-ref">Payment reference</Label>
            <Input
              id="claim-pay-ref"
              value={paymentReference}
              onChange={(e) => setPaymentReference(e.target.value)}
              placeholder="TX-2026-0001"
              required
            />
          </div>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={submitting}
          >
            Cancel
          </Button>
          <Button onClick={handleConfirm} disabled={submitting}>
            {submitting ? <Spinner aria-hidden="true" /> : <DollarSign aria-hidden="true" className="size-4" />}
            Mark as paid
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
