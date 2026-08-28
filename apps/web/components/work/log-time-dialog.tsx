"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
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

type LogTimeDialogProps = {
  taskId: string;
  taskTitle: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

type FormErrors = Partial<Record<"hours" | "workDate", string>>;

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function LogTimeDialog({
  taskId,
  taskTitle,
  open,
  onOpenChange,
}: LogTimeDialogProps) {
  const router = useRouter();
  const [submitting, setSubmitting] = React.useState(false);
  const [errors, setErrors] = React.useState<FormErrors>({});
  const [statusMessage, setStatusMessage] = React.useState("");

  function validate(data: FormData): FormErrors {
    const e: FormErrors = {};
    const hours = String(data.get("hours") ?? "").trim();
    if (!hours) e.hours = "Hours are required.";
    else if (Number.isNaN(Number(hours))) e.hours = "Hours must be a number.";
    else if (Number(hours) <= 0) e.hours = "Hours must be greater than 0.";
    else if (Number(hours) > 24) e.hours = "Hours must be at most 24.";
    if (!String(data.get("workDate") ?? "")) {
      e.workDate = "Work date is required.";
    }
    return e;
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const v = validate(data);
    setErrors(v);
    if (Object.keys(v).length > 0) {
      setStatusMessage("Please correct the highlighted fields.");
      return;
    }
    const payload = {
      hours: Number(String(data.get("hours") ?? "0")),
      workDate: String(data.get("workDate") ?? ""),
      note: String(data.get("note") ?? "").trim() || null,
    };
    setSubmitting(true);
    setStatusMessage("Logging time…");
    try {
      const res = await fetch(`/api/tasks/${taskId}/time-logs`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        const msg =
          err?.error && typeof err.error === "string"
            ? err.error
            : err?.error?.formErrors?.[0] ?? "Save failed";
        throw new Error(msg);
      }
      toast.success("Time logged", {
        description: `${payload.hours}h on ${taskTitle}`,
      });
      setStatusMessage("Saved");
      form.reset();
      onOpenChange(false);
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      setStatusMessage("Save failed");
      toast.error("Could not log time", { description: msg });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Log time</DialogTitle>
          <DialogDescription>{taskTitle}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="log-hours">
                Hours
                <span className="ml-0.5 text-destructive">*</span>
              </Label>
              <Input
                id="log-hours"
                name="hours"
                type="number"
                step="0.25"
                defaultValue="1"
                aria-invalid={!!errors.hours}
                aria-describedby={errors.hours ? "log-hours-error" : undefined}
              />
              {errors.hours && (
                <p id="log-hours-error" className="text-xs text-destructive">
                  {errors.hours}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="log-date">
                Work date
                <span className="ml-0.5 text-destructive">*</span>
              </Label>
              <Input
                id="log-date"
                name="workDate"
                type="date"
                defaultValue={todayIso()}
                aria-invalid={!!errors.workDate}
                aria-describedby={errors.workDate ? "log-date-error" : undefined}
              />
              {errors.workDate && (
                <p id="log-date-error" className="text-xs text-destructive">
                  {errors.workDate}
                </p>
              )}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="log-note">Note</Label>
            <textarea
              id="log-note"
              name="note"
              rows={3}
              placeholder="What was done in this session?"
              className="border-input bg-transparent placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 w-full rounded-md border px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-50"
            />
          </div>
          <DialogFooter className="items-center">
            <span
              role="status"
              aria-live="polite"
              className={`pop mr-auto text-xs ${
                statusMessage === "Saved" ? "text-emerald-600" : "text-muted-foreground"
              }`}
            >
              {statusMessage}
            </span>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting} aria-busy={submitting}>
              {submitting && <Spinner size="sm" />}
              {submitting ? "Saving…" : "Log time"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
