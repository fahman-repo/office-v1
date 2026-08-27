"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, Hourglass, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { EnrollmentStatus } from "@office/db/schema";

type Status = "none" | EnrollmentStatus;

export function RequestJoinButton({
  trainingId,
  initialStatus,
  employeeId,
}: {
  trainingId: string;
  initialStatus: Status;
  /** "self" uses the current user, otherwise pass an explicit employeeId. */
  employeeId: string | "self";
}) {
  const router = useRouter();
  const [status, setStatus] = React.useState<Status>(initialStatus);
  const [submitting, setSubmitting] = React.useState(false);
  const [cancelling, setCancelling] = React.useState(false);

  async function send(path: string, body: Record<string, unknown>, verb: "POST" | "PATCH") {
    const res = await fetch(path, {
      method: verb,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      const msg = err?.error && typeof err.error === "string" ? err.error : "Request failed";
      throw new Error(msg);
    }
    return res.json();
  }

  async function handleRequest() {
    setSubmitting(true);
    try {
      const body: Record<string, unknown> = {};
      if (employeeId !== "self") body.employeeId = employeeId;
      await send(`/api/training/${trainingId}/enroll`, body, "POST");
      setStatus("pending");
      toast.success("Request sent", {
        description: "Your request is awaiting HR approval.",
      });
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      toast.error("Could not request enrollment", { description: msg });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancel() {
    if (!confirm("Cancel your enrollment in this training?")) return;
    setCancelling(true);
    try {
      // The cancel button is shown when the user has an existing enrollment.
      // The cancel endpoint lives on the enrollment row; the training page
      // provides a list of enrollments with their ids via window data attr.
      // For the simple case (one enrollment per (training, employee) lookup
      // happens on the page), we just PATCH the first matching enrollment.
      // To keep the API surface simple, the detail page supplies the id via
      // a data attribute; the button reads it.
      const enrollmentId = (document.querySelector<HTMLElement>(
        "[data-my-enrollment-id]",
      ))?.dataset.myEnrollmentId;
      if (!enrollmentId) {
        toast.info("Reload to see updated state");
        return;
      }
      await send(
        `/api/training/${trainingId}/enrollments/${enrollmentId}`,
        { decision: "cancelled" },
        "PATCH",
      );
      setStatus("cancelled");
      toast.success("Enrollment cancelled");
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      toast.error("Could not cancel", { description: msg });
    } finally {
      setCancelling(false);
    }
  }

  if (status === "pending") {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Hourglass aria-hidden="true" className="size-4" />
        <span>Awaiting HR approval</span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleCancel}
          disabled={cancelling}
          aria-busy={cancelling}
        >
          {cancelling && <Spinner size="sm" label="Cancelling" />}
          {cancelling ? "Cancelling…" : "Cancel request"}
        </Button>
      </div>
    );
  }
  if (status === "approved") {
    return (
      <div className="flex items-center gap-2 text-sm text-emerald-600 dark:text-emerald-400">
        <CheckCircle2 aria-hidden="true" className="size-4" />
        <span>You are enrolled.</span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleCancel}
          disabled={cancelling}
          aria-busy={cancelling}
        >
          {cancelling && <Spinner size="sm" label="Cancelling" />}
          {cancelling ? "Cancelling…" : "Cancel"}
        </Button>
      </div>
    );
  }
  if (status === "waitlisted") {
    return (
      <div className="flex items-center gap-2 text-sm text-blue-600 dark:text-blue-400">
        <Hourglass aria-hidden="true" className="size-4" />
        <span>You are on the waitlist.</span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleCancel}
          disabled={cancelling}
          aria-busy={cancelling}
        >
          {cancelling ? "Cancelling…" : "Leave waitlist"}
        </Button>
      </div>
    );
  }
  if (status === "rejected" || status === "cancelled") {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <X aria-hidden="true" className="size-4" />
        <span>
          {status === "rejected" ? "Request was not approved." : "You cancelled this request."}
        </span>
      </div>
    );
  }
  if (status === "completed") {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <CheckCircle2 aria-hidden="true" className="size-4" />
        <span>You completed this training.</span>
      </div>
    );
  }
  return (
    <Button type="button" onClick={handleRequest} disabled={submitting} aria-busy={submitting}>
      {submitting ? <Spinner size="sm" label="Sending request" /> : <Send aria-hidden="true" className="size-4" />}
      {submitting ? "Sending…" : "Request to join"}
    </Button>
  );
}
