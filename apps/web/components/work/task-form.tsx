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
import {
  TASK_STATUSES,
  TASK_STATUS_LABEL,
  TASK_PRIORITIES,
  PRIORITY_LABEL,
  type TaskFormDefaults,
} from "@/lib/work/work-labels";

type Option = { id: string; label: string };

type ProjectOption = { id: string; name: string; code: string };
type EmployeeOption = { id: string; name: string; email: string };

type TaskFormProps = {
  projectOptions: ProjectOption[];
  assigneeOptions: EmployeeOption[];
  defaults?: TaskFormDefaults;
  defaultProjectId?: string;
  mode?: "create" | "edit";
  onDone?: () => void;
};

type FormErrors = Partial<
  Record<"title" | "estimatedHours" | "dueDate" | "projectId", string>
>;

const NONE = "__none__";

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function defaultDueIso() {
  const d = new Date();
  d.setDate(d.getDate() + 7);
  return d.toISOString().slice(0, 10);
}

function toDateInput(value: Date | string | null | undefined): string {
  if (!value) return "";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

export function TaskForm({
  projectOptions,
  assigneeOptions,
  defaults,
  defaultProjectId,
  mode = "create",
  onDone,
}: TaskFormProps) {
  const router = useRouter();
  const [errors, setErrors] = React.useState<FormErrors>({});
  const [submitting, setSubmitting] = React.useState(false);
  const [statusMessage, setStatusMessage] = React.useState("");
  const [projectId, setProjectId] = React.useState<string>(
    defaults?.projectId ?? defaultProjectId ?? projectOptions[0]?.id ?? NONE,
  );
  const [assigneeId, setAssigneeId] = React.useState<string>(
    defaults?.assigneeId ?? NONE,
  );
  const [status, setStatus] = React.useState<string>(
    defaults?.status ?? "planned",
  );
  const [priority, setPriority] = React.useState<string>(
    defaults?.priority ?? "medium",
  );
  const [tags, setTags] = React.useState<string>(
    (defaults?.tags ?? []).join(", "),
  );

  function validate(data: FormData): FormErrors {
    const e: FormErrors = {};
    if (!projectId || projectId === NONE) {
      e.projectId = "Choose a project.";
    }
    const title = String(data.get("title") ?? "").trim();
    if (!title) {
      e.title = "Task title is required.";
    } else if (title.length > 200) {
      e.title = "Title must be at most 200 characters.";
    }
    const estimated = String(data.get("estimatedHours") ?? "").trim();
    if (estimated && Number.isNaN(Number(estimated))) {
      e.estimatedHours = "Estimated hours must be a number.";
    } else if (estimated && Number(estimated) < 0) {
      e.estimatedHours = "Estimated hours must be a positive number.";
    }
    const start = String(data.get("startDate") ?? "");
    const due = String(data.get("dueDate") ?? "");
    if (start && due && new Date(due) < new Date(start)) {
      e.dueDate = "Due date must be on or after the start date.";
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

    const tagList = tags
      .split(",")
      .map((t) => t.trim())
      .filter((t) => t.length > 0);

    const payload = {
      projectId,
      title: String(data.get("title") ?? "").trim(),
      description: String(data.get("description") ?? "").trim() || null,
      assigneeId: assigneeId === NONE ? null : assigneeId,
      status,
      priority,
      estimatedHours: Number(String(data.get("estimatedHours") ?? "0")),
      loggedHours: Number(String(data.get("loggedHours") ?? "0")),
      startDate: String(data.get("startDate") ?? "") || null,
      dueDate: String(data.get("dueDate") ?? "") || null,
      tags: tagList.length > 0 ? tagList : null,
    };

    setSubmitting(true);
    setStatusMessage(mode === "edit" ? "Saving changes…" : "Creating task…");
    try {
      const res = await fetch(
        mode === "edit" ? `/api/tasks/${defaults?.id}` : "/api/tasks",
        {
          method: mode === "edit" ? "PATCH" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        const msg =
          err?.error && typeof err.error === "string"
            ? err.error
            : err?.error?.formErrors?.[0] ?? "Save failed";
        throw new Error(msg);
      }
      toast.success(mode === "edit" ? "Task updated" : "Task created", {
        description: payload.title,
      });
      setStatusMessage("Saved");
      if (onDone) onDone();
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      setStatusMessage("Save failed");
      toast.error("Could not save task", { description: msg });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <SelectField
        label="Project"
        name="project"
        value={projectId}
        onChange={setProjectId}
        error={errors.projectId}
        options={projectOptions.map((p) => ({
          id: p.id,
          label: `${p.code} — ${p.name}`,
        }))}
        required
      />

      <Field
        label="Title"
        name="title"
        error={errors.title}
        defaultValue={defaults?.title}
        required
        placeholder="e.g. Wire up notifications and alerts"
      />

      <TextAreaField
        label="Description"
        name="description"
        defaultValue={defaults?.description ?? undefined}
        placeholder="What needs to happen, acceptance criteria, links."
        rows={3}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Status"
          name="status"
          value={status}
          onChange={setStatus}
          options={TASK_STATUSES.map((s) => ({
            id: s,
            label: TASK_STATUS_LABEL[s] ?? s,
          }))}
        />
        <SelectField
          label="Priority"
          name="priority"
          value={priority}
          onChange={setPriority}
          options={TASK_PRIORITIES.map((p) => ({
            id: p,
            label: PRIORITY_LABEL[p] ?? p,
          }))}
        />
      </div>

      <SelectField
        label="Assignee"
        name="assignee"
        value={assigneeId}
        onChange={setAssigneeId}
        options={[
          { id: NONE, label: "Unassigned" },
          ...assigneeOptions.map((a) => ({
            id: a.id,
            label: `${a.name} — ${a.email}`,
          })),
        ]}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Estimated hours"
          name="estimatedHours"
          type="number"
          error={errors.estimatedHours}
          defaultValue={String(defaults?.estimatedHours ?? 0)}
        />
        {mode === "edit" && (
          <Field
            label="Logged hours"
            name="loggedHours"
            type="number"
            defaultValue={String(defaults?.estimatedHours ?? 0)}
          />
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Start date"
          name="startDate"
          type="date"
          defaultValue={toDateInput(defaults?.startDate) || todayIso()}
        />
        <Field
          label="Due date"
          name="dueDate"
          type="date"
          error={errors.dueDate}
          defaultValue={
            toDateInput(defaults?.dueDate) ||
            (mode === "create" ? defaultDueIso() : "")
          }
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="field-tags">Tags</Label>
        <Input
          id="field-tags"
          name="tags"
          value={tags}
          onChange={(e) => setTags(e.target.value)}
          placeholder="frontend, urgent, customer-facing"
        />
        <p className="text-xs text-muted-foreground">
          Comma-separated. Use to group related work for filtering.
        </p>
      </div>

      <div className="flex items-center justify-between gap-3 pt-2">
        <span
          role="status"
          aria-live="polite"
          className={`pop text-xs ${
            statusMessage === "Saved" ? "text-emerald-600" : "text-muted-foreground"
          }`}
        >
          {statusMessage}
        </span>
        <Button type="submit" disabled={submitting} aria-busy={submitting}>
          {submitting && <Spinner size="sm" />}
          {submitting
            ? "Saving…"
            : mode === "edit"
              ? "Save changes"
              : "Create task"}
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
  defaultValue,
  placeholder,
  rows = 3,
}: {
  label: string;
  name: string;
  defaultValue?: string;
  placeholder?: string;
  rows?: number;
}) {
  const id = `field-${name}`;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <textarea
        id={id}
        name={name}
        rows={rows}
        defaultValue={defaultValue}
        placeholder={placeholder}
        className="border-input bg-transparent placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 w-full rounded-md border px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-50"
      />
    </div>
  );
}

function SelectField({
  label,
  name,
  value,
  onChange,
  options,
  error,
  required,
}: {
  label: string;
  name: string;
  value: string;
  onChange: (v: string) => void;
  options: Option[];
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
