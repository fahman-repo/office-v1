"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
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

type CompleteDialogProps = {
  requestId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function CarpoolCompleteDialog({
  requestId,
  open,
  onOpenChange,
}: CompleteDialogProps) {
  const router = useRouter();
  const [notes, setNotes] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  async function handleConfirm() {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/carpool/${requestId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "complete",
          completionNotes: notes.trim() || null,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Request failed");
      }
      toast.success("Trip marked completed", {
        description: "The request has been closed out.",
      });
      onOpenChange(false);
      router.refresh();
      if (typeof window !== "undefined") window.location.reload();
    } catch (err) {
      toast.error("Could not complete request", {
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
            <CheckCircle2 aria-hidden="true" className="size-4 text-emerald-600" />
            Mark trip completed
          </DialogTitle>
          <DialogDescription>
            Record the completion of the trip. The car and driver will be freed.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="complete-notes">Completion notes (optional)</Label>
          <Textarea
            id="complete-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="e.g. Dropped off at 17:42, no incidents"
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
            onClick={handleConfirm}
            disabled={submitting}
            aria-busy={submitting}
          >
            {submitting && <Spinner size="sm" />}
            {submitting ? "Saving…" : "Mark completed"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
