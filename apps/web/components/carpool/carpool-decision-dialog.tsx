"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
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

type Step = "manager" | "ops";

type DecisionDialogProps = {
  requestId: string;
  step: Step;
  decision: "approved" | "rejected";
  summary: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function CarpoolDecisionDialog({
  requestId,
  step,
  decision,
  summary,
  open,
  onOpenChange,
}: DecisionDialogProps) {
  const router = useRouter();
  const [comment, setComment] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const isApproval = decision === "approved";

  async function handleConfirm() {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/carpool/${requestId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: step === "manager" ? "decide_manager" : "decide_ops",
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
          ? `Carpool request approved`
          : `Carpool request rejected`,
        {
          description: `${summary} — ${step === "manager" ? "Manager" : "Ops"} decision recorded.`,
        },
      );
      onOpenChange(false);
      setComment("");
      router.refresh();
      if (typeof window !== "undefined") window.location.reload();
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
          <DialogTitle className="flex items-center gap-2">
            {isApproval ? (
              <Check aria-hidden="true" className="size-4 text-emerald-600" />
            ) : (
              <X aria-hidden="true" className="size-4 text-destructive" />
            )}
            {isApproval ? "Approve" : "Reject"} carpool request
          </DialogTitle>
          <DialogDescription>
            {summary}
            <br />
            {step === "manager"
              ? "You are the direct manager for this request. Your decision moves it to Ops review, or closes it as rejected."
              : "You are an Ops approver. Your decision finalises the request."}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="decision-comment">Comment (optional)</Label>
          <textarea
            id="decision-comment"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={3}
            placeholder={
              isApproval
                ? "Anything Ops or the requester should know"
                : "Reason for rejecting"
            }
            className="border-input bg-transparent placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 w-full rounded-md border px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-[3px]"
          />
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
            variant={isApproval ? "default" : "destructive"}
            onClick={handleConfirm}
            disabled={submitting}
            aria-busy={submitting}
          >
            {submitting && <Spinner size="sm" />}
            {submitting
              ? "Saving…"
              : isApproval
                ? "Confirm approval"
                : "Confirm rejection"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
