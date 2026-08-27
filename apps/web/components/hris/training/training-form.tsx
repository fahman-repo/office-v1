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
import { LiveRegion } from "@/components/ui/live-region";
import {
  TRAINING_CATEGORIES,
  TRAINING_LOCATIONS,
} from "@office/db/schema";
import {
  TRAINING_CATEGORY_LABELS,
  TRAINING_LOCATION_LABELS,
} from "@/lib/training-labels";

type TrainingFormInitial = {
  id: string;
  title: string;
  description: string | null;
  category: string;
  startAt: Date;
  endAt: Date;
  location: string;
  venue: string | null;
  trainerName: string;
  trainerEmail: string | null;
  capacity: number | null;
  materialsUrl: string | null;
  prerequisites: string | null;
  status: string;
};

type TrainingFormProps = {
  mode: "create" | "edit";
  initial?: TrainingFormInitial;
  onDone?: () => void;
};

type FormErrors = Partial<
  Record<
    "title" | "trainerName" | "startDate" | "startTime" | "endDate" | "endTime" | "capacity" | "trainerEmail" | "materialsUrl",
    string
  >
>;

function pad(n: number) {
  return n.toString().padStart(2, "0");
}
function toLocalDateTime(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function fromLocalDateTime(s: string): Date {
  // s is "YYYY-MM-DDTHH:MM"
  return new Date(s);
}

export function TrainingForm({ mode, initial, onDone }: TrainingFormProps) {
  const router = useRouter();
  const [errors, setErrors] = React.useState<FormErrors>({});
  const [submitting, setSubmitting] = React.useState(false);
  const [statusMessage, setStatusMessage] = React.useState("");

  function validate(data: FormData): FormErrors {
    const e: FormErrors = {};
    if (!String(data.get("title") ?? "").trim()) e.title = "Title is required.";
    if (!String(data.get("trainerName") ?? "").trim())
      e.trainerName = "Trainer name is required.";
    const startDate = String(data.get("startDate") ?? "").trim();
    const startTime = String(data.get("startTime") ?? "").trim();
    const endDate = String(data.get("endDate") ?? "").trim();
    const endTime = String(data.get("endTime") ?? "").trim();
    if (!startDate) e.startDate = "Start date is required.";
    if (!startTime) e.startTime = "Start time is required.";
    if (!endDate) e.endDate = "End date is required.";
    if (!endTime) e.endTime = "End time is required.";
    if (startDate && startTime && endDate && endTime) {
      const start = new Date(`${startDate}T${startTime}`);
      const end = new Date(`${endDate}T${endTime}`);
      if (Number.isNaN(start.getTime())) e.startDate = "Invalid start date.";
      else if (Number.isNaN(end.getTime())) e.endDate = "Invalid end date.";
      else if (end <= start) e.endTime = "End must be after start.";
    }
    const cap = String(data.get("capacity") ?? "").trim();
    if (cap && (Number.isNaN(Number(cap)) || Number(cap) < 1))
      e.capacity = "Capacity must be a positive number.";
    const email = String(data.get("trainerEmail") ?? "").trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      e.trainerEmail = "Enter a valid email.";
    const url = String(data.get("materialsUrl") ?? "").trim();
    if (url) {
      try {
        new URL(url);
      } catch {
        e.materialsUrl = "Enter a valid URL.";
      }
    }
    return e;
  }

  async function submit(payload: Record<string, unknown>, publish: boolean) {
    const url = mode === "create" ? "/api/training" : `/api/training/${initial!.id}`;
    const method = mode === "create" ? "POST" : "PATCH";
    const body = { ...payload, publish };
    const res = await fetch(url, {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      const msg = err?.error && typeof err.error === "string" ? err.error : "Save failed";
      throw new Error(msg);
    }
    return res.json();
  }

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>,
    publish: boolean,
  ) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const v = validate(data);
    setErrors(v);
    if (Object.keys(v).length > 0) {
      setStatusMessage("Please correct the highlighted fields.");
      const firstKey = Object.keys(v)[0];
      const el = form.querySelector<HTMLInputElement | HTMLSelectElement>(`[name="${firstKey}"]`);
      if (el) el.focus();
      return;
    }
    const start = fromLocalDateTime(
      `${data.get("startDate")}T${data.get("startTime")}`,
    );
    const end = fromLocalDateTime(
      `${data.get("endDate")}T${data.get("endTime")}`,
    );
    const capacity = String(data.get("capacity") ?? "").trim();
    const payload = {
      title: String(data.get("title") ?? "").trim(),
      description: String(data.get("description") ?? "").trim() || null,
      category: String(data.get("category") ?? "other"),
      startAt: start.toISOString(),
      endAt: end.toISOString(),
      location: String(data.get("location") ?? "office"),
      venue: String(data.get("venue") ?? "").trim() || null,
      trainerName: String(data.get("trainerName") ?? "").trim(),
      trainerEmail: String(data.get("trainerEmail") ?? "").trim() || null,
      capacity: capacity ? Number(capacity) : null,
      materialsUrl: String(data.get("materialsUrl") ?? "").trim() || null,
      prerequisites: String(data.get("prerequisites") ?? "").trim() || null,
      status: initial?.status ?? "draft",
    };
    setSubmitting(true);
    setStatusMessage(publish ? "Publishing…" : "Saving…");
    try {
      const result = await submit(payload, publish);
      toast.success(
        publish
          ? "Training published"
          : mode === "create" ? "Training drafted" : "Training updated",
        {
          description: `${payload.title} has been saved.`,
        },
      );
      setStatusMessage("Saved");
      if (onDone) onDone();
      // If creating, navigate to the new training's detail page.
      if (mode === "create" && result?.data?.id) {
        router.push(`/dashboard/training/${result.data.id}`);
      } else {
        router.refresh();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      setStatusMessage("Save failed");
      toast.error("Could not save training", { description: msg });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => handleSubmit(e, false)}
    >
      <div className="space-y-1.5">
        <Label htmlFor="training-title">
          Title <span className="ml-0.5 text-destructive">*</span>
        </Label>
        <Input
          id="training-title"
          name="title"
          defaultValue={initial?.title}
          aria-invalid={!!errors.title}
          aria-describedby={errors.title ? "title-error" : undefined}
        />
        {errors.title && (
          <p id="title-error" className="text-xs text-destructive">
            {errors.title}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="training-description">Description</Label>
        <textarea
          id="training-description"
          name="description"
          defaultValue={initial?.description ?? ""}
          rows={3}
          className="border-input placeholder:text-muted-foreground flex min-h-[80px] w-full rounded-md border bg-transparent px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <CategoryField defaultValue={initial?.category} />
        <LocationField defaultValue={initial?.location} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <DateTimeField
          dateLabel="Start date"
          timeLabel="Start time"
          dateName="startDate"
          timeName="startTime"
          defaultDate={initial?.startAt}
          defaultTime={initial?.startAt}
          dateError={errors.startDate}
          timeError={errors.startTime}
        />
        <DateTimeField
          dateLabel="End date"
          timeLabel="End time"
          dateName="endDate"
          timeName="endTime"
          defaultDate={initial?.endAt}
          defaultTime={initial?.endAt}
          dateError={errors.endDate}
          timeError={errors.endTime}
        />
      </div>
      {errors.endTime && (errors.endTime.includes("End must be")) && (
        <p role="alert" className="text-xs text-destructive">
          {errors.endTime}
        </p>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="training-venue">Venue</Label>
        <Input
          id="training-venue"
          name="venue"
          placeholder="e.g. HQ — Training Room 3"
          defaultValue={initial?.venue ?? ""}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="training-trainer">
            Trainer <span className="ml-0.5 text-destructive">*</span>
          </Label>
          <Input
            id="training-trainer"
            name="trainerName"
            defaultValue={initial?.trainerName}
            aria-invalid={!!errors.trainerName}
            aria-describedby={errors.trainerName ? "trainerName-error" : undefined}
          />
          {errors.trainerName && (
            <p id="trainerName-error" className="text-xs text-destructive">
              {errors.trainerName}
            </p>
          )}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="training-trainer-email">Trainer email</Label>
          <Input
            id="training-trainer-email"
            name="trainerEmail"
            type="email"
            inputMode="email"
            spellCheck={false}
            defaultValue={initial?.trainerEmail ?? ""}
            aria-invalid={!!errors.trainerEmail}
            aria-describedby={errors.trainerEmail ? "trainerEmail-error" : undefined}
          />
          {errors.trainerEmail && (
            <p id="trainerEmail-error" className="text-xs text-destructive">
              {errors.trainerEmail}
            </p>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="training-capacity">Capacity</Label>
          <Input
            id="training-capacity"
            name="capacity"
            type="number"
            min={1}
            placeholder="No limit"
            defaultValue={initial?.capacity ?? ""}
            aria-invalid={!!errors.capacity}
            aria-describedby={errors.capacity ? "capacity-error" : undefined}
          />
          {errors.capacity && (
            <p id="capacity-error" className="text-xs text-destructive">
              {errors.capacity}
            </p>
          )}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="training-materials">Materials URL</Label>
          <Input
            id="training-materials"
            name="materialsUrl"
            type="url"
            inputMode="url"
            spellCheck={false}
            placeholder="https://…"
            defaultValue={initial?.materialsUrl ?? ""}
            aria-invalid={!!errors.materialsUrl}
            aria-describedby={errors.materialsUrl ? "materialsUrl-error" : undefined}
          />
          {errors.materialsUrl && (
            <p id="materialsUrl-error" className="text-xs text-destructive">
              {errors.materialsUrl}
            </p>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="training-prereq">Prerequisites</Label>
        <Input
          id="training-prereq"
          name="prerequisites"
          placeholder="e.g. Bring a laptop"
          defaultValue={initial?.prerequisites ?? ""}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <LiveRegion politeness="polite">
          {statusMessage}
        </LiveRegion>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="submit"
            variant="outline"
            disabled={submitting}
            aria-busy={submitting}
          >
            {submitting && <Spinner size="sm" label="Saving draft" />}
            {submitting
              ? "Saving…"
              : mode === "create"
                ? "Save as draft"
                : "Save changes"}
          </Button>
          {initial?.status !== "cancelled" && (
            <Button
              type="button"
              onClick={(e) => {
                const form = e.currentTarget.closest("form");
                if (!form) return;
                handleSubmit(
                  {
                    currentTarget: form,
                    preventDefault() {},
                    target: form,
                  } as unknown as React.FormEvent<HTMLFormElement>,
                  true,
                );
              }}
              disabled={submitting}
            >
              {submitting && <Spinner size="sm" label="Publishing" />}
              {submitting
                ? "Publishing…"
                : mode === "create"
                  ? "Save & publish"
                  : "Save & publish"}
            </Button>
          )}
        </div>
      </div>
    </form>
  );
}

function CategoryField({ defaultValue }: { defaultValue?: string }) {
  const [value, setValue] = React.useState(defaultValue ?? "other");
  return (
    <div className="space-y-1.5">
      <Label htmlFor="training-category">Category</Label>
      <input type="hidden" name="category" value={value} />
      <Select value={value} onValueChange={setValue}>
        <SelectTrigger id="training-category">
          <SelectValue placeholder="Select category" />
        </SelectTrigger>
        <SelectContent>
          {TRAINING_CATEGORIES.map((c) => (
            <SelectItem key={c} value={c}>
              {TRAINING_CATEGORY_LABELS[c]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function LocationField({ defaultValue }: { defaultValue?: string }) {
  const [value, setValue] = React.useState(defaultValue ?? "office");
  return (
    <div className="space-y-1.5">
      <Label htmlFor="training-location">Location</Label>
      <input type="hidden" name="location" value={value} />
      <Select value={value} onValueChange={setValue}>
        <SelectTrigger id="training-location">
          <SelectValue placeholder="Select location" />
        </SelectTrigger>
        <SelectContent>
          {TRAINING_LOCATIONS.map((l) => (
            <SelectItem key={l} value={l}>
              {TRAINING_LOCATION_LABELS[l]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function DateTimeField({
  dateLabel,
  timeLabel,
  dateName,
  timeName,
  defaultDate,
  defaultTime,
  dateError,
  timeError,
}: {
  dateLabel: string;
  timeLabel: string;
  dateName: string;
  timeName: string;
  defaultDate?: Date;
  defaultTime?: Date;
  dateError?: string;
  timeError?: string;
}) {
  return (
    <>
      <div className="space-y-1.5">
        <Label htmlFor={`dt-${dateName}`}>
          {dateLabel} <span className="ml-0.5 text-destructive">*</span>
        </Label>
        <Input
          id={`dt-${dateName}`}
          name={dateName}
          type="date"
          defaultValue={defaultDate ? toLocalDateTime(defaultDate).slice(0, 10) : ""}
          aria-invalid={!!dateError}
          aria-describedby={dateError ? `${dateName}-error` : undefined}
        />
        {dateError && (
          <p id={`${dateName}-error`} className="text-xs text-destructive">
            {dateError}
          </p>
        )}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`dt-${timeName}`}>
          {timeLabel} <span className="ml-0.5 text-destructive">*</span>
        </Label>
        <Input
          id={`dt-${timeName}`}
          name={timeName}
          type="time"
          defaultValue={defaultTime ? toLocalDateTime(defaultTime).slice(11, 16) : ""}
          aria-invalid={!!timeError && !dateError}
          aria-describedby={timeError && !dateError ? `${timeName}-error` : undefined}
        />
        {timeError && !dateError && (
          <p id={`${timeName}-error`} className="text-xs text-destructive">
            {timeError}
          </p>
        )}
      </div>
    </>
  );
}
