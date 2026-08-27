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

type Option = { id: string; label: string };

type EmployeeFormProps = {
  mode: "create" | "edit";
  initial?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    phone: string | null;
    employeeNumber: string;
    title: string;
    status: string;
    employmentType: string;
    departmentId: string;
    roleId: string;
    managerId: string | null;
    hireDate: string;
    salary: number | null;
    location: string | null;
  };
  departments: Option[];
  roles: Option[];
  managers: Option[];
  onDone?: () => void;
};

type FormErrors = Partial<
  Record<
    | "firstName"
    | "lastName"
    | "email"
    | "employeeNumber"
    | "title"
    | "hireDate"
    | "departmentId"
    | "roleId"
    | "salary",
    string
  >
>;

const NONE = "__none__";

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function toIsoDate(s: string): string {
  if (!s) return new Date().toISOString();
  return new Date(`${s}T00:00:00`).toISOString();
}

export function EmployeeForm({
  mode,
  initial,
  departments,
  roles,
  managers,
  onDone,
}: EmployeeFormProps) {
  const router = useRouter();
  const [errors, setErrors] = React.useState<FormErrors>({});
  const [submitting, setSubmitting] = React.useState(false);
  const [statusMessage, setStatusMessage] = React.useState("");
  const firstErrorRef = React.useRef<HTMLInputElement | HTMLSelectElement | null>(null);

  function validate(data: FormData): FormErrors {
    const e: FormErrors = {};
    if (!String(data.get("firstName") ?? "").trim()) e.firstName = "First name is required.";
    if (!String(data.get("lastName") ?? "").trim()) e.lastName = "Last name is required.";
    const email = String(data.get("email") ?? "").trim();
    if (!email) e.email = "Email is required.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.email = "Enter a valid email.";
    if (!String(data.get("employeeNumber") ?? "").trim()) e.employeeNumber = "Employee number is required.";
    if (!String(data.get("title") ?? "").trim()) e.title = "Title is required.";
    if (!String(data.get("hireDate") ?? "").trim()) e.hireDate = "Hire date is required.";
    if (!String(data.get("departmentId") ?? "")) e.departmentId = "Select a department.";
    if (!String(data.get("roleId") ?? "")) e.roleId = "Select a role.";
    const salary = String(data.get("salary") ?? "").trim();
    if (salary && Number.isNaN(Number(salary))) e.salary = "Salary must be a number.";
    return e;
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const v = validate(data);
    setErrors(v);
    if (Object.keys(v).length > 0) {
      setStatusMessage("Please correct the highlighted fields.");
      const firstKey = Object.keys(v)[0];
      const el = form.querySelector<HTMLInputElement | HTMLSelectElement>(`[name="${firstKey}"]`);
      if (el) {
        firstErrorRef.current = el;
        el.focus();
      }
      return;
    }

    const payload = {
      firstName: String(data.get("firstName") ?? "").trim(),
      lastName: String(data.get("lastName") ?? "").trim(),
      email: String(data.get("email") ?? "").trim(),
      phone: String(data.get("phone") ?? "").trim() || null,
      employeeNumber: String(data.get("employeeNumber") ?? "").trim(),
      title: String(data.get("title") ?? "").trim(),
      status: String(data.get("status") ?? "active"),
      employmentType: String(data.get("employmentType") ?? "full_time"),
      departmentId: String(data.get("departmentId") ?? ""),
      roleId: String(data.get("roleId") ?? ""),
      managerId: (() => {
        const v = String(data.get("managerId") ?? NONE);
        return v === NONE ? null : v;
      })(),
      hireDate: toIsoDate(String(data.get("hireDate") ?? "")),
      salary: (() => {
        const s = String(data.get("salary") ?? "").trim();
        return s ? Number(s) : null;
      })(),
      location: String(data.get("location") ?? "").trim() || null,
    };

    setSubmitting(true);
    setStatusMessage("Saving…");
    try {
      const url = mode === "create" ? "/api/employees" : `/api/employees/${initial!.id}`;
      const method = mode === "create" ? "POST" : "PATCH";
      const res = await fetch(url, {
        method,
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
      toast.success(mode === "create" ? "Employee created" : "Employee updated", {
        description: `${payload.firstName} ${payload.lastName} has been saved.`,
      });
      setStatusMessage("Saved");
      if (onDone) onDone();
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      setStatusMessage("Save failed");
      toast.error("Could not save employee", { description: msg });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="First name" name="firstName" error={errors.firstName} defaultValue={initial?.firstName} required />
        <Field label="Last name" name="lastName" error={errors.lastName} defaultValue={initial?.lastName} required />
      </div>
      <Field
        label="Email"
        name="email"
        type="email"
        error={errors.email}
        defaultValue={initial?.email}
        required
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Phone" name="phone" type="tel" defaultValue={initial?.phone ?? ""} />
        <Field
          label="Employee number"
          name="employeeNumber"
          error={errors.employeeNumber}
          defaultValue={initial?.employeeNumber}
          required
        />
      </div>
      <Field label="Title" name="title" error={errors.title} defaultValue={initial?.title} required />

      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Department"
          name="departmentId"
          error={errors.departmentId}
          defaultValue={initial?.departmentId}
          options={departments}
          required
        />
        <SelectField
          label="Role"
          name="roleId"
          error={errors.roleId}
          defaultValue={initial?.roleId}
          options={roles}
          required
        />
      </div>

      <SelectField
        label="Manager"
        name="managerId"
        defaultValue={initial?.managerId ?? NONE}
        options={[{ id: NONE, label: "— No manager —" }, ...managers]}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Hire date"
          name="hireDate"
          type="date"
          error={errors.hireDate}
          defaultValue={
            initial?.hireDate
              ? new Date(initial.hireDate).toISOString().slice(0, 10)
              : todayIso()
          }
          required
        />
        <Field
          label="Salary (USD)"
          name="salary"
          type="number"
          error={errors.salary}
          defaultValue={initial?.salary != null ? String(initial.salary) : ""}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Status"
          name="status"
          defaultValue={initial?.status ?? "active"}
          options={[
            { id: "active", label: "Active" },
            { id: "onboarding", label: "Onboarding" },
            { id: "on_leave", label: "On leave" },
            { id: "suspended", label: "Suspended" },
            { id: "terminated", label: "Terminated" },
          ]}
        />
        <SelectField
          label="Employment type"
          name="employmentType"
          defaultValue={initial?.employmentType ?? "full_time"}
          options={[
            { id: "full_time", label: "Full time" },
            { id: "part_time", label: "Part time" },
            { id: "contract", label: "Contract" },
            { id: "intern", label: "Intern" },
          ]}
        />
      </div>

      <Field label="Location" name="location" defaultValue={initial?.location ?? ""} />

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
            : mode === "create"
              ? "Create employee"
              : "Save changes"}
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
}: {
  label: string;
  name: string;
  type?: string;
  error?: string;
  defaultValue?: string;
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
      <Input
        id={id}
        name={name}
        type={type}
        defaultValue={defaultValue}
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

function SelectField({
  label,
  name,
  options,
  defaultValue,
  error,
  required,
}: {
  label: string;
  name: string;
  options: Option[];
  defaultValue?: string;
  error?: string;
  required?: boolean;
}) {
  const id = `field-${name}`;
  const errId = `${id}-error`;
  const [value, setValue] = React.useState(defaultValue ?? "");
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>
        {label}
        {required && <span className="ml-0.5 text-destructive">*</span>}
      </Label>
      <input type="hidden" name={name} value={value === NONE ? "" : value} />
      <Select value={value} onValueChange={setValue}>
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
