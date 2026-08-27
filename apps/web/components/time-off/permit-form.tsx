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
import { hhmmToMinutes } from "@/lib/time-off/derive-day-status";

const ALL_DAY = "__all_day__";

type Field = "permitDate" | "type" | "time" | "reason";
type Errors = Partial<Record<Field, string>>;

const TYPE_OPTIONS: Array<{ id: string; label: string }> = [
  { id: "late_in", label: "Late in" },
  { id: "early_out", label: "Early out" },
  { id: "sick", label: "Sick" },
  { id: "personal", label: "Personal" },
  { id: "other", label: "Other" },
];

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function toIsoDate(s: string): string {
  if (!s) return new Date().toISOString();
  return new Date(`${s}T00:00:00`).toISOString();
}

export function PermitForm({ onDone }: { onDone?: () => void }) {
  const router = useRouter();
  const [errors, setErrors] = React.useState<Errors>({});
  const [submitting, setSubmitting] = React.useState(false);
  const [type, setType] = React.useState("personal");
  const [timeMode, setTimeMode] = React.useState(ALL_DAY);

  function validate(form: HTMLFormElement): Errors {
    const data = new FormData(form);
    const e: Errors = {};
    if (!String(data.get("permitDate") ?? "").trim()) e.permitDate = "Pick a date.";
    if (!String(data.get("type") ?? "").trim()) e.type = "Pick a type.";
    const mode = String(data.get("timeMode") ?? ALL_DAY);
    if (mode !== ALL_DAY) {
      const start = String(data.get("startTime") ?? "").trim();
      const end = String(data.get("endTime") ?? "").trim();
      if (!start || !end) e.time = "Both start and end time are required.";
      else if (hhmmToMinutes(end)! <= hhmmToMinutes(start)!) e.time = "End must be after start.";
    }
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

    let startMinutes: number | null = null;
    let endMinutes: number | null = null;
    if (timeMode !== ALL_DAY) {
      startMinutes = hhmmToMinutes(String(data.get("startTime") ?? ""));
      endMinutes = hhmmToMinutes(String(data.get("endTime") ?? ""));
    }

    const payload = {
      permitDate: toIsoDate(String(data.get("permitDate") ?? "")),
      type: String(data.get("type") ?? "personal"),
      reason: String(data.get("reason") ?? "").trim() || null,
      startMinutes,
      endMinutes,
    };

    setSubmitting(true);
    try {
      const res = await fetch("/api/permits", {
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
      toast.success("Permit submitted", { description: "Your manager has been notified." });
      onDone?.();
      router.refresh();
    } catch (err) {
      toast.error("Could not file permit", {
        description: err instanceof Error ? err.message : "Unknown error",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Date" name="permitDate" type="date" defaultValue={todayIso()} required error={errors.permitDate} />
        <SelectField
          label="Type"
          name="type"
          value={type}
          onChange={setType}
          options={TYPE_OPTIONS}
          required
          error={errors.type}
        />
      </div>
      <SelectField
        label="Time"
        name="timeMode"
        value={timeMode}
        onChange={setTimeMode}
        options={[
          { id: ALL_DAY, label: "All day" },
          { id: "partial", label: "Specific time window" },
        ]}
        error={errors.time}
      />
      {timeMode !== ALL_DAY && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Start" name="startTime" type="time" defaultValue="09:00" required />
          <Field label="End" name="endTime" type="time" defaultValue="11:00" required />
        </div>
      )}
      <Field label="Reason (optional)" name="reason" defaultValue="" />
      <div className="flex justify-end">
        <Button type="submit" disabled={submitting} aria-busy={submitting}>
          {submitting && <Spinner size="sm" />}
          {submitting ? "Submitting…" : "Submit permit"}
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
