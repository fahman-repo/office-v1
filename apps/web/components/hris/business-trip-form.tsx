"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Spinner } from "@/components/ui/spinner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type Option = { id: string; label: string };

type EmployeeRef = {
  id: string;
  name: string;
  email: string;
};

type BusinessTripFormProps = {
  requesterOptions?: EmployeeRef[];
  defaultRequesterId?: string;
  onDone?: () => void;
};

type FormErrors = Partial<
  Record<
    | "employeeId"
    | "destination"
    | "purpose"
    | "startDate"
    | "endDate"
    | "estimatedBudget"
    | "currency"
    | "transportType"
    | "accommodation"
    | "cashAdvanceAmount",
    string
  >
>;

const NONE = "__none__";

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function defaultEndIso() {
  const d = new Date();
  d.setDate(d.getDate() + 3);
  return d.toISOString().slice(0, 10);
}

const CURRENCIES = [
  { id: "IDR", label: "IDR — Indonesian Rupiah" },
  { id: "USD", label: "USD — US Dollar" },
  { id: "SGD", label: "SGD — Singapore Dollar" },
  { id: "EUR", label: "EUR — Euro" },
  { id: "GBP", label: "GBP — British Pound" },
  { id: "JPY", label: "JPY — Japanese Yen" },
];

const TRANSPORTS = [
  { id: "plane", label: "Plane" },
  { id: "train", label: "Train" },
  { id: "car", label: "Car" },
  { id: "bus", label: "Bus" },
  { id: "ship", label: "Ship" },
  { id: "other", label: "Other" },
];

const ACCOMMODATIONS = [
  { id: "hotel", label: "Hotel" },
  { id: "guesthouse", label: "Guesthouse / Airbnb" },
  { id: "relative", label: "Staying with relatives" },
  { id: "none", label: "None / day trip" },
];

export function BusinessTripForm({
  requesterOptions = [],
  defaultRequesterId,
  onDone,
}: BusinessTripFormProps) {
  const router = useRouter();
  const [errors, setErrors] = React.useState<FormErrors>({});
  const [submitting, setSubmitting] = React.useState(false);
  const [statusMessage, setStatusMessage] = React.useState("");
  const [cashAdvance, setCashAdvance] = React.useState(false);

  function validate(data: FormData, isCashAdvance: boolean): FormErrors {
    const e: FormErrors = {};
    const employeeId = String(data.get("employeeId") ?? "");
    if (requesterOptions.length > 0 && !employeeId) {
      e.employeeId = "Select the requester.";
    }
    if (!String(data.get("destination") ?? "").trim()) {
      e.destination = "Destination is required.";
    }
    if (!String(data.get("purpose") ?? "").trim()) {
      e.purpose = "Purpose is required.";
    }
    const start = String(data.get("startDate") ?? "");
    const end = String(data.get("endDate") ?? "");
    if (!start) e.startDate = "Departure date is required.";
    if (!end) e.endDate = "Return date is required.";
    if (start && end && new Date(end) < new Date(start)) {
      e.endDate = "Return date must be on or after the departure date.";
    }
    const budget = String(data.get("estimatedBudget") ?? "").trim();
    if (!budget) e.estimatedBudget = "Estimated budget is required.";
    else if (Number.isNaN(Number(budget))) {
      e.estimatedBudget = "Budget must be a number.";
    } else if (Number(budget) < 0) {
      e.estimatedBudget = "Budget must be a positive number.";
    }
    if (isCashAdvance) {
      const cash = String(data.get("cashAdvanceAmount") ?? "").trim();
      if (!cash) e.cashAdvanceAmount = "Cash advance amount is required.";
      else if (Number.isNaN(Number(cash))) {
        e.cashAdvanceAmount = "Amount must be a number.";
      } else if (Number(cash) <= 0) {
        e.cashAdvanceAmount = "Amount must be greater than 0.";
      }
    }
    return e;
  }

  async function submit(event: React.FormEvent<HTMLFormElement>, asDraft: boolean) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const v = validate(data, cashAdvance);
    setErrors(v);
    if (Object.keys(v).length > 0) {
      setStatusMessage("Please correct the highlighted fields.");
      const firstKey = Object.keys(v)[0];
      const el = form.querySelector<HTMLElement>(`[name="${firstKey}"]`);
      if (el) (el as HTMLInputElement).focus();
      return;
    }

    const payload = {
      employeeId: String(data.get("employeeId") ?? defaultRequesterId ?? ""),
      destination: String(data.get("destination") ?? "").trim(),
      purpose: String(data.get("purpose") ?? "").trim(),
      startDate: String(data.get("startDate") ?? ""),
      endDate: String(data.get("endDate") ?? ""),
      estimatedBudget: Number(String(data.get("estimatedBudget") ?? "0")),
      currency: String(data.get("currency") ?? "IDR"),
      transportType: String(data.get("transportType") ?? "plane"),
      accommodation: String(data.get("accommodation") ?? "hotel"),
      cashAdvanceRequested: cashAdvance,
      cashAdvanceAmount: cashAdvance
        ? Number(String(data.get("cashAdvanceAmount") ?? "0"))
        : null,
      notes: String(data.get("notes") ?? "").trim() || null,
      submit: !asDraft,
    };

    setSubmitting(true);
    setStatusMessage(asDraft ? "Saving draft…" : "Submitting…");
    try {
      const res = await fetch("/api/business-trips", {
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
      toast.success(
        asDraft ? "Trip saved as draft" : "Trip submitted for approval",
        {
          description: `${payload.destination} — ${formatStartEnd(payload.startDate, payload.endDate)}`,
        },
      );
      setStatusMessage("Saved");
      if (onDone) onDone();
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      setStatusMessage("Save failed");
      toast.error("Could not save trip", { description: msg });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={(e) => submit(e, false)}
      noValidate
      className="space-y-4"
    >
      {requesterOptions.length > 0 && (
        <SelectField
          label="Requester"
          name="employeeId"
          options={requesterOptions.map((e) => ({ id: e.id, label: `${e.name} — ${e.email}` }))}
          defaultValue={defaultRequesterId ?? requesterOptions[0]?.id}
          error={errors.employeeId}
          required
        />
      )}

      <Field
        label="Destination"
        name="destination"
        error={errors.destination}
        placeholder="e.g. Jakarta, Indonesia"
        required
      />

      <TextAreaField
        label="Purpose"
        name="purpose"
        error={errors.purpose}
        placeholder="Business objective for this trip"
        rows={2}
        required
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Departure date"
          name="startDate"
          type="date"
          error={errors.startDate}
          defaultValue={todayIso()}
          required
        />
        <Field
          label="Return date"
          name="endDate"
          type="date"
          error={errors.endDate}
          defaultValue={defaultEndIso()}
          required
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Estimated budget"
          name="estimatedBudget"
          type="number"
          error={errors.estimatedBudget}
          defaultValue="0"
          required
        />
        <SelectField
          label="Currency"
          name="currency"
          options={CURRENCIES}
          defaultValue="IDR"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Transport"
          name="transportType"
          options={TRANSPORTS}
          defaultValue="plane"
        />
        <SelectField
          label="Accommodation"
          name="accommodation"
          options={ACCOMMODATIONS}
          defaultValue="hotel"
        />
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <Checkbox
            id="cashAdvanceRequested"
            checked={cashAdvance}
            onCheckedChange={(v) => setCashAdvance(v === true)}
          />
          <Label htmlFor="cashAdvanceRequested" className="cursor-pointer">
            Request cash advance
          </Label>
        </div>
        {cashAdvance && (
          <Field
            label="Cash advance amount"
            name="cashAdvanceAmount"
            type="number"
            error={errors.cashAdvanceAmount}
            placeholder="Amount"
            required
          />
        )}
      </div>

      <TextAreaField
        label="Notes"
        name="notes"
        placeholder="Any preferences, dietary needs, or context for HR (optional)"
        rows={3}
      />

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
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={submitting}
            onClick={(e) => submit(e as unknown as React.FormEvent<HTMLFormElement>, true)}
          >
            Save as draft
          </Button>
          <Button type="submit" disabled={submitting} aria-busy={submitting}>
            {submitting && <Spinner size="sm" />}
            {submitting ? "Submitting…" : "Submit for approval"}
          </Button>
        </div>
      </div>
    </form>
  );
}

function formatStartEnd(start: string, end: string): string {
  try {
    const opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" };
    return `${new Intl.DateTimeFormat("en-US", opts).format(new Date(start))} – ${new Intl.DateTimeFormat("en-US", opts).format(new Date(end))}`;
  } catch {
    return `${start} – ${end}`;
  }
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
}: {
  label: string;
  name: string;
  error?: string;
  required?: boolean;
  placeholder?: string;
  rows?: number;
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
  const [value, setValue] = React.useState(defaultValue ?? options[0]?.id ?? "");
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
