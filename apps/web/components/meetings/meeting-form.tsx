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

export type EmployeeRef = {
  id: string;
  name: string;
  email: string;
};

export type MeetingFormValues = {
  id?: string;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  location: string | null;
  meetingLink: string | null;
  organizerId: string | null;
  notes: string | null;
};

type MeetingFormProps = {
  /** When set, the form is in edit mode and pre-fills from these values. */
  initial?: MeetingFormValues;
  organizerOptions?: EmployeeRef[];
  onDone?: () => void;
};

type FormErrors = Partial<
  Record<
    | "title"
    | "date"
    | "startTime"
    | "endTime"
    | "organizerId",
    string
  >
>;

const NONE = "__none__";

function todayLocal(): string {
  const d = new Date();
  const tzOffset = d.getTimezoneOffset() * 60_000;
  return new Date(d.getTime() - tzOffset).toISOString().slice(0, 10);
}

function defaultStart(): string {
  const d = new Date();
  const h = d.getHours();
  return `${String(h + (d.getMinutes() >= 30 ? 1 : 0)).padStart(2, "0")}:00`;
}

function addOneHour(t: string): string {
  const [h, m] = t.split(":").map(Number);
  const next = h! + 1;
  return `${String(next > 23 ? 23 : next).padStart(2, "0")}:${String(m ?? 0).padStart(2, "0")}`;
}

export function MeetingForm({
  initial,
  organizerOptions = [],
  onDone,
}: MeetingFormProps) {
  const router = useRouter();
  const isEdit = !!initial?.id;
  const [errors, setErrors] = React.useState<FormErrors>({});
  const [submitting, setSubmitting] = React.useState(false);
  const [statusMessage, setStatusMessage] = React.useState("");
  const [organizer, setOrganizer] = React.useState<string>(
    initial?.organizerId ?? organizerOptions[0]?.id ?? NONE
  );

  function validate(data: FormData): FormErrors {
    const e: FormErrors = {};
    if (!String(data.get("title") ?? "").trim()) {
      e.title = "Title is required.";
    }
    if (!String(data.get("date") ?? "")) {
      e.date = "Date is required.";
    }
    const st = String(data.get("startTime") ?? "");
    const et = String(data.get("endTime") ?? "");
    if (!st) e.startTime = "Start time is required.";
    if (!et) e.endTime = "End time is required.";
    if (st && et && et <= st) {
      e.endTime = "End time must be after start time.";
    }
    if (organizerOptions.length > 0 && organizer === NONE) {
      e.organizerId = "Select the organizer.";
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
      const firstKey = Object.keys(v)[0];
      const el = form.querySelector<HTMLElement>(`[name="${firstKey}"]`);
      if (el) (el as HTMLInputElement).focus();
      return;
    }

    const payload: Record<string, unknown> = {
      title: String(data.get("title") ?? "").trim(),
      date: String(data.get("date") ?? ""),
      startTime: String(data.get("startTime") ?? ""),
      endTime: String(data.get("endTime") ?? ""),
      location: String(data.get("location") ?? "").trim() || null,
      meetingLink: String(data.get("meetingLink") ?? "").trim() || null,
      notes: String(data.get("notes") ?? "").trim() || null,
    };
    if (organizerOptions.length > 0 && organizer !== NONE) {
      payload.organizerId = organizer;
    }

    setSubmitting(true);
    setStatusMessage(isEdit ? "Saving…" : "Scheduling…");
    try {
      const res = await fetch(
        isEdit ? `/api/meetings/${initial!.id}` : "/api/meetings",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        const msg =
          err?.error && typeof err.error === "string"
            ? err.error
            : err?.error?.formErrors?.[0] ?? "Save failed";
        throw new Error(msg);
      }
      toast.success(isEdit ? "Meeting updated" : "Meeting scheduled", {
        description: payload.title as string,
      });
      setStatusMessage("Saved");
      if (onDone) onDone();
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      setStatusMessage("Save failed");
      toast.error("Could not save meeting", { description: msg });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Field
        label="Title"
        name="title"
        error={errors.title}
        defaultValue={initial?.title ?? ""}
        placeholder="e.g. Weekly sync"
        required
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Field
          label="Date"
          name="date"
          type="date"
          error={errors.date}
          defaultValue={initial?.date ?? todayLocal()}
          required
        />
        <Field
          label="Start time"
          name="startTime"
          type="time"
          error={errors.startTime}
          defaultValue={initial?.startTime ?? defaultStart()}
          required
        />
        <Field
          label="End time"
          name="endTime"
          type="time"
          error={errors.endTime}
          defaultValue={initial?.endTime ?? addOneHour(defaultStart())}
          required
        />
      </div>

      <Field
        label="Location"
        name="location"
        error={undefined}
        defaultValue={initial?.location ?? ""}
        placeholder="e.g. Meeting Room A"
      />

      <Field
        label="Meeting link"
        name="meetingLink"
        type="url"
        error={undefined}
        defaultValue={initial?.meetingLink ?? ""}
        placeholder="https://meet.example.com/abc"
      />

      {organizerOptions.length > 0 && (
        <SelectField
          label="Organizer"
          name="organizerId"
          options={organizerOptions.map((e) => ({
            id: e.id,
            label: `${e.name} — ${e.email}`,
          }))}
          value={organizer}
          onChange={setOrganizer}
          error={errors.organizerId}
          required
        />
      )}

      <TextAreaField
        label="Notes"
        name="notes"
        placeholder="Agenda or anything attendees should know (optional)"
        rows={3}
        defaultValue={initial?.notes ?? ""}
      />

      <div className="flex items-center justify-between gap-3 pt-2">
        <span
          role="status"
          aria-live="polite"
          className={`text-xs ${
            statusMessage === "Saved"
              ? "text-emerald-600"
              : "text-muted-foreground"
          }`}
        >
          {statusMessage}
        </span>
        <Button type="submit" disabled={submitting} aria-busy={submitting}>
          {submitting && <Spinner size="sm" />}
          {submitting
            ? isEdit ? "Saving…" : "Scheduling…"
            : isEdit ? "Save changes" : "Schedule meeting"}
        </Button>
      </div>
    </form>
  );
}

function Field({
  label,
  name,
  type = "text",
  error,
  defaultValue,
  required,
  placeholder,
}: {
  label: string;
  name: string;
  type?: string;
  error?: string;
  defaultValue?: string;
  required?: boolean;
  placeholder?: string;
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
        placeholder={placeholder}
        aria-invalid={!!error}
        aria-describedby={error ? errId : undefined}
        required={required}
      />
      {error && (
        <p id={errId} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function TextAreaField({
  label,
  name,
  error,
  required,
  placeholder,
  rows = 3,
  defaultValue,
}: {
  label: string;
  name: string;
  error?: string;
  required?: boolean;
  placeholder?: string;
  rows?: number;
  defaultValue?: string;
}) {
  const id = `field-${name}`;
  const errId = `${id}-error`;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>
        {label}
        {required && <span className="ml-0.5 text-destructive">*</span>}
      </Label>
      <textarea
        id={id}
        name={name}
        rows={rows}
        placeholder={placeholder}
        defaultValue={defaultValue}
        aria-invalid={!!error}
        aria-describedby={error ? errId : undefined}
        required={required}
        className="border-input bg-transparent placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 w-full rounded-md border px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-50"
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
  options,
  value,
  onChange,
  error,
  required,
}: {
  label: string;
  name: string;
  options: { id: string; label: string }[];
  value?: string;
  onChange?: (v: string) => void;
  error?: string;
  required?: boolean;
}) {
  const id = `field-${name}`;
  const errId = `${id}-error`;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>
        {label}
        {required && <span className="ml-0.5 text-destructive">*</span>}
      </Label>
      <input type="hidden" name={name} value={value === NONE ? "" : value} />
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} aria-invalid={!!error} aria-describedby={error ? errId : undefined}>
          <SelectValue placeholder="Select…" />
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
