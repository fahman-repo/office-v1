"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";

type Props = {
  kind: "permit" | "leave";
  id: string;
  status: string;
  canAct: boolean;
  onAfter?: () => void;
};

export function ApprovalActions({ kind, id, status, canAct, onAfter }: Props) {
  const router = useRouter();
  const [comment, setComment] = React.useState("");
  const [submitting, setSubmitting] = React.useState<null | "approve" | "reject">(null);

  if (!canAct) return null;

  async function submit(decision: "approve" | "reject") {
    setSubmitting(decision);
    try {
      const res = await fetch(`/api/${kind}s/${id}/decision`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ decision, comment: comment.trim() || null }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        const msg = typeof data?.error === "string" ? data.error : "Request failed";
        throw new Error(msg);
      }
      toast.success(
        decision === "approve"
          ? status === "pending_manager"
            ? "Approved by manager"
            : "Approved by HR"
          : "Rejected",
      );
      onAfter?.();
      router.refresh();
    } catch (err) {
      toast.error("Could not save decision", {
        description: err instanceof Error ? err.message : "Unknown error",
      });
    } finally {
      setSubmitting(null);
    }
  }

  return (
    <div className="space-y-3 rounded-md border p-4">
      <div className="space-y-1.5">
        <Label htmlFor="approval-comment">Comment (optional)</Label>
        <textarea
          id="approval-comment"
          rows={3}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Add context for the requester…"
          className="border-input bg-transparent ring-offset-background placeholder:text-muted-foreground focus-visible:ring-ring flex min-h-[80px] w-full rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
        />
      </div>
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={!!submitting}
          onClick={() => submit("reject")}
        >
          {submitting === "reject" && <Spinner size="sm" />}
          Reject
        </Button>
        <Button
          type="button"
          disabled={!!submitting}
          onClick={() => submit("approve")}
        >
          {submitting === "approve" && <Spinner size="sm" />}
          Approve
        </Button>
      </div>
    </div>
  );
}
