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
  CURRENCIES,
  PROJECT_STATUSES,
  PROJECT_STATUS_LABEL,
  PROJECT_PRIORITIES,
  PRIORITY_LABEL,
  type ProjectFormDefaults,
} from "@/lib/work/work-labels";

type Option = { id: string; label: string };

type DepartmentOption = { id: string; name: string };
type EmployeeOption = { id: string; name: string; email: string };

type ProjectFormProps = {
  departmentOptions: DepartmentOption[];
  managerOptions: EmployeeOption[];
  defaults?: ProjectFormDefaults;
  mode?: "create" | "edit";
  onDone?: () => void;
};

type FormErrors = Partial<
  Record<"name" | "code" | "startDate" | "targetEndDate" | "budget", string>
>;

const NONE = "__none__";

function defaultTargetIso() {
  const d = new Date();
  d.setDate(d.getDate() + 30);
  return d.toISOString().slice(0, 10);
}

function toDateInput(value: Date | string | null | undefined): string {
  if (!value) return "";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

export function ProjectForm({
  departmentOptions,
  managerOptions,
  defaults,
  mode = "create",
  onDone,
}: ProjectFormProps) {
  const router = useRouter();
  const [errors, setErrors] = React.useState<FormErrors>({});
  const [submitting, setSubmitting] = React.useState(false);
  const [statusMessage, setStatusMessage] = React.useState("");
  const [status, setStatus] = React.useState<string>(
    defaults?.status ?? "planning",
  );
  const [priority, setPriority] = React.useState<string>(
    defaults?.priority ?? "medium",
  );
  const [departmentId, setDepartmentId] = React.useState<string>(
    defaults?.departmentId ?? NONE,
  );
  const [managerId, setManagerId] = React.useState<string>(
    defaults?.managerId ?? NONE,
  );
  const [currency, setCurrency] = React.useState<string>(
    defaults?.currency ?? "IDR",
  );

  function validate(data: FormData): FormErrors {
    const e: FormErrors = {};
    const name = String(data.get("name") ?? "").trim();
    if (!name) e.name = "Project name is required.";
    const code = String(data.get("code") ?? "").trim();
    if (!code) e.code = "Project code is required.";
    const start = String(data.get("startDate") ?? "");
    const target = String(data.get("targetEndDate") ?? "");
    if (start && target && new Date(target) < new Date(start)) {
      e.targetEndDate = "Target end date must be on or after the start date.";
    }
    const budget = String(data.get("budget") ?? "").trim();
    if (budget && Number.isNaN(Number(budget))) {
      e.budget = "Budget must be a number.";
    } else if (budget && Number(budget) < 0) {
      e.budget = "Budget must be a positive number.";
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

    const payload = {
      name: String(data.get("name") ?? "").trim(),
      code: String(data.get("code") ?? "").trim().toUpperCase(),
      description: String(data.get("description") ?? "").trim() || null,
      departmentId: departmentId === NONE ? null : departmentId,
      managerId: managerId === NONE ? null : managerId,
      status,
      priority,
      startDate: String(data.get("startDate") ?? "") || null,
      targetEndDate: String(data.get("targetEndDate") ?? "") || null,
      budget: Number(String(data.get("budget") ?? "0")),
      currency,
    };

    setSubmitting(true);
    setStatusMessage(mode === "edit" ? "Saving changes…" : "Creating project…");
    try {
      const res = await fetch(
        mode === "edit" ? `/api/projects/${defaults?.id}` : "/api/projects",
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
      toast.success(mode === "edit" ? "Project updated" : "Project created", {
        description: payload.name,
      });
      setStatusMessage("Saved");
      if (onDone) onDone();
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      setStatusMessage("Save failed");
      toast.error("Could not save project", { description: msg });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Project name"
          name="name"
          error={errors.name}
          defaultValue={defaults?.name}
          required
          placeholder="e.g. Customer Loyalty Program"
        />
        <Field
          label="Project code"
          name="code"
          error={errors.code}
          defaultValue={defaults?.code}
          required
          placeholder="e.g. PRJ-MKT-003"
        />
      </div>

      <TextAreaField
        label="Description"
        name="description"
        defaultValue={defaults?.description ?? undefined}
        placeholder="Goals, scope, and success metrics."
        rows={3}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Status"
          name="__status"
          value={status}
          onChange={setStatus}
          options={PROJECT_STATUSES.map((s) => ({
            id: s,
            label: PROJECT_STATUS_LABEL[s] ?? s,
          }))}
        />
        <SelectField
          label="Priority"
          name="__priority"
          value={priority}
          onChange={setPriority}
          options={PROJECT_PRIORITIES.map((p) => ({
            id: p,
            label: PRIORITY_LABEL[p] ?? p,
          }))}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Department"
          name="__department"
          value={departmentId}
          onChange={setDepartmentId}
          options={[
            { id: NONE, label: "Unassigned" },
            ...departmentOptions.map((d) => ({ id: d.id, label: d.name })),
          ]}
        />
        <SelectField
          label="Project manager"
          name="__manager"
          value={managerId}
          onChange={setManagerId}
          options={[
            { id: NONE, label: "Unassigned" },
            ...managerOptions.map((m) => ({
              id: m.id,
              label: `${m.name} — ${m.email}`,
            })),
          ]}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Start date"
          name="startDate"
          type="date"
          defaultValue={
            toDateInput(defaults?.startDate) || undefined
          }
        />
        <Field
          label="Target end date"
          name="targetEndDate"
          type="date"
          error={errors.targetEndDate}
          defaultValue={
            toDateInput(defaults?.targetEndDate) ||
            (mode === "create" ? defaultTargetIso() : undefined)
          }
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Budget"
          name="budget"
          type="number"
          error={errors.budget}
          defaultValue={String(defaults?.budget ?? 0)}
        />
        <SelectField
          label="Currency"
          name="__currency"
          value={currency}
          onChange={setCurrency}
          options={CURRENCIES}
        />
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
              : "Create project"}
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
  required,
  placeholder,
  rows = 3,
}: {
  label: string;
  name: string;
  defaultValue?: string;
  required?: boolean;
  placeholder?: string;
  rows?: number;
}) {
  const id = `field-${name}`;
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
}: {
  label: string;
  name: string;
  value: string;
  onChange: (v: string) => void;
  options: Option[];
}) {
  const id = `field-${name}`;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id}>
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
    </div>
  );
}
