"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, X, Hourglass, CheckCheck, Ban, Star } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { EnrollmentStatusBadge } from "./enrollment-status-badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";

type EnrollmentStatus =
  | "pending"
  | "approved"
  | "waitlisted"
  | "rejected"
  | "cancelled"
  | "completed"
  | "no_show";

export type ManageableEnrollment = {
  id: string;
  trainingId: string;
  employeeId: string;
  employeeName: string;
  employeeEmail: string;
  employeeTitle: string | null;
  departmentName: string | null;
  status: EnrollmentStatus;
  employeeInitiated: boolean;
  /** Date or ISO string (RSC serializes Dates to strings). */
  requestedAt: Date | string;
  decidedAt: Date | string | null;
  decidedByName: string | null;
  decisionNote: string | null;
  attendanceScore: number | null;
};

export function ManageEnrollments({
  trainingId,
  enrollments,
  trainingStatus,
}: {
  trainingId: string;
  enrollments: ManageableEnrollment[];
  trainingStatus: string;
}) {
  const router = useRouter();
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [decisionFor, setDecisionFor] = React.useState<{
    enrollment: ManageableEnrollment;
    decision: "approved" | "rejected" | "waitlisted";
  } | null>(null);
  const [decisionNote, setDecisionNote] = React.useState("");
  const [attendanceFor, setAttendanceFor] = React.useState<ManageableEnrollment | null>(null);
  const [attendanceScore, setAttendanceScore] = React.useState("");

  async function act(
    enrollmentId: string,
    decision: string,
    extras: Record<string, unknown> = {},
  ) {
    setBusyId(enrollmentId);
    try {
      const res = await fetch(
        `/api/training/${trainingId}/enrollments/${enrollmentId}`,
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ decision, ...extras }),
        },
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error ?? "Action failed");
      }
      toast.success("Updated");
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      toast.error("Could not update", { description: msg });
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDecision() {
    if (!decisionFor) return;
    const { enrollment, decision } = decisionFor;
    await act(enrollment.id, decision, { note: decisionNote.trim() || undefined });
    setDecisionFor(null);
    setDecisionNote("");
  }

  async function confirmAttendance() {
    if (!attendanceFor) return;
    const score = Number(attendanceScore);
    if (Number.isNaN(score) || score < 0 || score > 100) {
      toast.error("Score must be 0–100");
      return;
    }
    await act(attendanceFor.id, "completed", { attendanceScore: score });
    setAttendanceFor(null);
    setAttendanceScore("");
  }

  if (enrollments.length === 0) {
    return (
      <p className="rounded-md border border-dashed bg-muted/30 px-4 py-8 text-center text-sm text-muted-foreground">
        No enrollments yet.
      </p>
    );
  }

  return (
    <>
      <ul role="list" className="space-y-2">
        {enrollments.map((en) => {
          const isBusy = busyId === en.id;
          return (
            <li
              key={en.id}
              className="flex flex-col gap-2 rounded-md border bg-card p-3 sm:flex-row sm:items-center sm:gap-3"
              data-enrollment-id={en.id}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-medium">
                    {en.employeeName}
                  </span>
                  <EnrollmentStatusBadge status={en.status} />
                  {en.employeeInitiated && en.status === "pending" && (
                    <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-amber-700 dark:text-amber-400">
                      Requested
                    </span>
                  )}
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                  {en.employeeTitle && <span>{en.employeeTitle}</span>}
                  {en.departmentName && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{en.departmentName}</span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span>{en.employeeEmail}</span>
                </div>
                {en.decisionNote && (
                  <p className="mt-1 text-xs italic text-muted-foreground">
                    “{en.decisionNote}”
                  </p>
                )}
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {en.status === "pending" && (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="gap-1"
                      onClick={() =>
                        setDecisionFor({ enrollment: en, decision: "approved" })
                      }
                      disabled={isBusy}
                      aria-busy={isBusy}
                    >
                      <Check aria-hidden="true" className="size-3.5" />
                      Approve
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="gap-1"
                      onClick={() =>
                        setDecisionFor({ enrollment: en, decision: "waitlisted" })
                      }
                      disabled={isBusy}
                      aria-busy={isBusy}
                    >
                      <Hourglass aria-hidden="true" className="size-3.5" />
                      Waitlist
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      className="gap-1"
                      onClick={() =>
                        setDecisionFor({ enrollment: en, decision: "rejected" })
                      }
                      disabled={isBusy}
                      aria-busy={isBusy}
                    >
                      <X aria-hidden="true" className="size-3.5" />
                      Reject
                    </Button>
                  </>
                )}
                {(trainingStatus === "in_progress" || trainingStatus === "completed") &&
                  (en.status === "approved" || en.status === "no_show") && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="gap-1"
                      onClick={() => {
                        setAttendanceFor(en);
                        setAttendanceScore(
                          en.attendanceScore != null ? String(en.attendanceScore) : "",
                        );
                      }}
                      disabled={isBusy}
                      aria-busy={isBusy}
                    >
                      <CheckCheck aria-hidden="true" className="size-3.5" />
                      Mark attended
                    </Button>
                  )}
                {en.status === "completed" && en.attendanceScore != null && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    <Star aria-hidden="true" className="size-3.5" />
                    {en.attendanceScore}
                  </span>
                )}
                {(en.status === "pending" ||
                  en.status === "approved" ||
                  en.status === "waitlisted") && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => act(en.id, "cancelled", { note: "Cancelled by HR." })}
                    disabled={isBusy}
                    aria-busy={isBusy}
                    aria-label={`Cancel enrollment for ${en.employeeName}`}
                  >
                    {isBusy ? <Spinner size="sm" label="Cancelling" /> : <Ban aria-hidden="true" className="size-3.5" />}
                    {isBusy ? "Cancelling…" : "Cancel"}
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <Dialog
        open={!!decisionFor}
        onOpenChange={(open) => {
          if (!open) {
            setDecisionFor(null);
            setDecisionNote("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {decisionFor?.decision === "approved" && "Approve enrollment"}
              {decisionFor?.decision === "rejected" && "Reject enrollment"}
              {decisionFor?.decision === "waitlisted" && "Move to waitlist"}
            </DialogTitle>
            <DialogDescription>
              {decisionFor && (
                <>
                  Decision for{" "}
                  <strong>{decisionFor.enrollment.employeeName}</strong> on
                  this training. The note (optional) is shown to the employee.
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="decision-note">Note (optional)</Label>
            <Input
              id="decision-note"
              value={decisionNote}
              onChange={(e) => setDecisionNote(e.target.value)}
              placeholder="e.g. Capacity reached for this cohort."
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="ghost" onClick={() => setDecisionFor(null)}>
              Cancel
            </Button>
            <Button
              variant={
                decisionFor?.decision === "rejected" ? "destructive" : "default"
              }
              onClick={confirmDecision}
            >
              Confirm{" "}
              {decisionFor?.decision === "approved" && "approval"}
              {decisionFor?.decision === "rejected" && "rejection"}
              {decisionFor?.decision === "waitlisted" && "waitlist"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!attendanceFor}
        onOpenChange={(open) => {
          if (!open) {
            setAttendanceFor(null);
            setAttendanceScore("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Mark as attended</DialogTitle>
            <DialogDescription>
              Record the attendance score for{" "}
              <strong>{attendanceFor?.employeeName}</strong>. 0–100.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="attendance-score">Attendance score</Label>
            <Input
              id="attendance-score"
              type="number"
              min={0}
              max={100}
              value={attendanceScore}
              onChange={(e) => setAttendanceScore(e.target.value)}
              placeholder="85"
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="ghost" onClick={() => setAttendanceFor(null)}>
              Cancel
            </Button>
            <Button onClick={confirmAttendance}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
