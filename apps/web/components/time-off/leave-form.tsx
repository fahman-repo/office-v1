"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const TYPE_OPTIONS: Array<{ id: string; label: string }> = [
  { id: "annual", label: "Annual" },
  { id: "unpaid", label: "Unpaid" },
  { id: "sick", label: "Sick" },
];

type Field = "leaveType" | "startDate" | "endDate";
type Errors = Partial<Record<Field, string>>;

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function toIsoDate(s: string): string {
  if (!s) return new Date().toISOString();
  return new Date(`${s}T00:00:00`).toISOString();
}

export function LeaveForm({
  remaining,
  onDone,
}: {
  remaining: { leaveType: string; remainingDays: number; quotaDays: number; usedDays: number } | null;
  onDone?: () => void;
}) {
  const router = useRouter();
  const [errors, setErrors] = React.useState<Errors>({});
  const [submitting, setSubmitting] = React.useState(false);
  const [leaveType, setLeaveType] = React.useState("annual");

  function validate(form: HTMLFormElement): Errors {
    const data = new FormData(form);
    const e: Errors = {};
    const start = String(data.get("startDate") ?? "").trim();
    const end = String(data.get("endDate") ?? "").trim();
    if (!start) e.startDate = "Pick a start date.";
    if (!end) e.endDate = "Pick an end date.";
    if (start && end && new Date(end) < new Date(start)) {
      e.endDate = "End date must be on or after the start date.";
    }
    if (!String(data.get("leaveType") ?? "").trim()) e.leaveType = "Pick a leave type.";
    return e;
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const e = validate(form);
    setErrors(e);
    if (Object.keys(e).length > 0) {
      const firstKey = Object.keys(e)[0]!;
      const el = form.querySelector<HTMLElement>(`[name="${firstKey}"]`);
      el?.focus();
      return;
    }

    const payload = {
      leaveType: String(data.get("leaveType") ?? "annual"),
      startDate: toIsoDate(String(data.get("startDate") ?? "")),
      endDate: toIsoDate(String(data.get("endDate") ?? "")),
      reason: String(data.get("reason") ?? "").trim() || null,
    };

    setSubmitting(true);
    try {
      const res = await fetch("/api/leaves", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        const msg =
          typeof data?.error === "string"
            ? data.error
            : data?.error?.formErrors?.[0] ?? "Could not save";
        throw new Error(msg);
      }
      toast.success("Leave request submitted", { description: "Awaiting manager approval." });
      onDone?.();
      router.refresh();
    } catch (err) {
      toast.error("Could not submit leave", {
        description: err instanceof Error ? err.message : "Unknown error",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {remaining && (
        <p className="text-xs text-muted-foreground">
          Annual balance: {remaining.remainingDays.toFixed(1)} of {remaining.quotaDays} days remaining
          ({remaining.usedDays.toFixed(1)} used).
        </p>
      )}
      <SelectField
        label="Leave type"
        name="leaveType"
        value={leaveType}
        onChange={setLeaveType}
        options={TYPE_OPTIONS}
        required
        error={errors.leaveType}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Start date" name="startDate" type="date" defaultValue={todayIso()} required error={errors.startDate} />
        <Field label="End date" name="endDate" type="date" defaultValue={todayIso()} required error={errors.endDate} />
      </div>
      <Field label="Reason (optional)" name="reason" defaultValue="" />
      <div className="flex justify-end">
        <Button type="submit" disabled={submitting} aria-busy={submitting}>
          {submitting && <Spinner size="sm" />}
          {submitting ? "Submitting…" : "Submit leave"}
        </Button>
      </div>
    </form>
  );
}

function Field({
  label,
  name,
  type = "text",
  defaultValue,
  required,
  error,
}: {
  label: string;
  name: string;
  type?: string;
  defaultValue?: string;
  required?: boolean;
  error?: string;
}) {
  const id = `field-${name}`;
  const errId = `${id}-error`;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>
        {label}
        {required && <span className="ml-0.5 text-destructive">*</span>}
      </Label>
      <Input
        id={id}
        name={name}
        type={type}
        defaultValue={defaultValue}
        aria-invalid={!!error}
        aria-describedby={error ? errId : undefined}
      />
      {error && (
        <p id={errId} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function SelectField({
  label,
  name,
  value,
  onChange,
  options,
  required,
  error,
}: {
  label: string;
  name: string;
  value: string;
  onChange: (v: string) => void;
  options: Array<{ id: string; label: string }>;
  required?: boolean;
  error?: string;
}) {
  const id = `field-${name}`;
  const errId = `${id}-error`;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>
        {label}
        {required && <span className="ml-0.5 text-destructive">*</span>}
      </Label>
      <input type="hidden" name={name} value={value} />
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} aria-invalid={!!error} aria-describedby={error ? errId : undefined}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((opt) => (
            <SelectItem key={opt.id} value={opt.id}>
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {error && (
        <p id={errId} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
