"use client";

import * as React from "react";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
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
  step: "manager" | "hr";
  decision: "approved" | "rejected";
  providerName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDecided?: () => void;
};

export function ClaimDecisionDialog({
  claimId,
  step,
  decision,
  providerName,
  open,
  onOpenChange,
  onDecided,
}: Props) {
  const [comment, setComment] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const isApproval = decision === "approved";

  async function handleConfirm() {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/benefits/claims/${claimId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: step === "manager" ? "decide_manager" : "decide_hr",
          decision,
          comment: comment.trim() || null,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Request failed");
      }
      toast.success(
        isApproval
          ? `Claim for ${providerName} approved`
          : `Claim for ${providerName} rejected`,
      );
      onOpenChange(false);
      onDecided?.();
    } catch (err) {
      toast.error("Could not record decision", {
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
          <DialogTitle>
            {isApproval ? "Approve" : "Reject"} claim
          </DialogTitle>
          <DialogDescription>
            {step === "manager" ? "Manager" : "HR"} decision for the claim
            against {providerName}. This action is recorded in the audit log.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="claim-decision-comment">Comment (optional)</Label>
          <Textarea
            id="claim-decision-comment"
            rows={3}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={
              isApproval
                ? "Looks reasonable. Approving."
                : "Documentation missing."
            }
          />
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={submitting}
          >
            Cancel
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={submitting}
            variant={isApproval ? "default" : "destructive"}
          >
            {submitting ? (
              <Spinner aria-hidden="true" />
            ) : isApproval ? (
              <Check aria-hidden="true" className="size-4" />
            ) : (
              <X aria-hidden="true" className="size-4" />
            )}
            {isApproval ? "Approve" : "Reject"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
