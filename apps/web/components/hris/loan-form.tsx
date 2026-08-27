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
import { installment, totalInterest } from "@/lib/loans/installments";
import { formatCurrency } from "@/lib/format";

type Option = { id: string; label: string };

type EmployeeRef = {
  id: string;
  name: string;
  email: string;
};

type LoanFormProps = {
  employeeOptions?: EmployeeRef[];
  defaultEmployeeId?: string;
  onDone?: () => void;
};

type FormErrors = Partial<
  Record<
    | "employeeId"
    | "purpose"
    | "principalAmount"
    | "annualInterestRate"
    | "termMonths",
    string
  >
>;

const NONE = "__none__";

const CURRENCIES = [
  { id: "IDR", label: "IDR — Indonesian Rupiah" },
  { id: "USD", label: "USD — US Dollar" },
  { id: "SGD", label: "SGD — Singapore Dollar" },
  { id: "EUR", label: "EUR — Euro" },
  { id: "GBP", label: "GBP — British Pound" },
  { id: "JPY", label: "JPY — Japanese Yen" },
];

function TodayField() {
  const today = new Date().toISOString().slice(0, 10);
  return <Input name="disbursementDate" type="date" defaultValue={today} />;
}

export function LoanForm({
  employeeOptions = [],
  defaultEmployeeId,
  onDone,
}: LoanFormProps) {
  const router = useRouter();
  const [errors, setErrors] = React.useState<FormErrors>({});
  const [submitting, setSubmitting] = React.useState(false);
  const [statusMessage, setStatusMessage] = React.useState("");

  const [principalInput, setPrincipalInput] = React.useState("");
  const [rateInput, setRateInput] = React.useState("0");
  const [termInput, setTermInput] = React.useState("12");
  const [currency, setCurrency] = React.useState("IDR");

  const principal = Number(principalInput) || 0;
  const rate = Number(rateInput) || 0;
  const term = Number(termInput) || 0;
  const preview =
    term > 0 && principal > 0
      ? {
          monthly: installment(principal, rate, term),
          interest: totalInterest(principal, rate, term),
        }
      : null;

  function validate(data: FormData): FormErrors {
    const e: FormErrors = {};
    const employeeId = String(data.get("employeeId") ?? "");
    if (employeeOptions.length > 0 && !employeeId) {
      e.employeeId = "Select the employee.";
    }
    if (!String(data.get("purpose") ?? "").trim()) {
      e.purpose = "Purpose is required.";
    }
    const principal = String(data.get("principalAmount") ?? "").trim();
    if (!principal) e.principalAmount = "Principal amount is required.";
    else if (Number.isNaN(Number(principal)) || Number(principal) <= 0) {
      e.principalAmount = "Principal must be a positive number.";
    }
    const rate = String(data.get("annualInterestRate") ?? "").trim();
    if (rate === "") e.annualInterestRate = "Interest rate is required.";
    else if (Number.isNaN(Number(rate)) || Number(rate) < 0) {
      e.annualInterestRate = "Interest rate must be a non-negative number.";
    }
    const term = String(data.get("termMonths") ?? "").trim();
    if (!term) e.termMonths = "Term is required.";
    else if (Number.isNaN(Number(term)) || Number(term) < 1) {
      e.termMonths = "Term must be at least 1 month.";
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
      if (el) el.focus();
      return;
    }

    const disb = String(data.get("disbursementDate") ?? "");
    const payload = {
      employeeId: String(data.get("employeeId") ?? defaultEmployeeId ?? ""),
      purpose: String(data.get("purpose") ?? "").trim(),
      notes: String(data.get("notes") ?? "").trim() || null,
      principalAmount: Number(String(data.get("principalAmount") ?? "0")),
      annualInterestRate: Number(String(data.get("annualInterestRate") ?? "0")),
      termMonths: Number(String(data.get("termMonths") ?? "0")),
      currency: String(data.get("currency") ?? "IDR"),
      disbursementDate: disb ? new Date(disb) : null,
    };

    setSubmitting(true);
    setStatusMessage("Creating loan…");
    try {
      const res = await fetch("/api/loans", {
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
      toast.success("Loan created and submitted", {
        description: `${payload.purpose} — ${formatCurrency(payload.principalAmount, payload.currency)}`,
      });
      setStatusMessage("Saved");
      if (onDone) onDone();
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      setStatusMessage("Save failed");
      toast.error("Could not create loan", { description: msg });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {employeeOptions.length > 0 && (
        <SelectField
          label="Employee"
          name="employeeId"
          options={employeeOptions.map((e) => ({
            id: e.id,
            label: `${e.name} — ${e.email}`,
          }))}
          defaultValue={defaultEmployeeId ?? employeeOptions[0]?.id}
          error={errors.employeeId}
          required
        />
      )}

      <Field
        label="Purpose"
        name="purpose"
        error={errors.purpose}
        placeholder="e.g. Home appliance purchase"
        required
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Principal amount"
          name="principalAmount"
          type="number"
          min="1"
          step="0.01"
          error={errors.principalAmount}
          placeholder="0"
          required
          onValue={setPrincipalInput}
        />
        <SelectField
          label="Currency"
          name="currency"
          options={CURRENCIES}
          defaultValue="IDR"
          onValue={setCurrency}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Annual interest rate (%)"
          name="annualInterestRate"
          type="number"
          min="0"
          step="0.1"
          error={errors.annualInterestRate}
          defaultValue="0"
          onValue={setRateInput}
        />
        <Field
          label="Term (months)"
          name="termMonths"
          type="number"
          min="1"
          step="1"
          error={errors.termMonths}
          defaultValue="12"
          onValue={setTermInput}
        />
      </div>

      <div>
        <Label htmlFor="field-disbursementDate">Disbursement date</Label>
        <div className="mt-1.5">
          <TodayField />
        </div>
      </div>

      {preview && (
        <div className="rounded-md border bg-muted/40 p-3 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Est. monthly installment</span>
            <span className="font-semibold">
              {formatCurrency(preview.monthly, currency)}
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between">
            <span className="text-muted-foreground">Total interest</span>
            <span className="font-medium">
              {formatCurrency(preview.interest, currency)}
            </span>
          </div>
        </div>
      )}

      <div>
        <Label htmlFor="field-notes">Notes</Label>
        <textarea
          id="field-notes"
          name="notes"
          rows={3}
          placeholder="Deduction method, reference, or context for HR (optional)"
          className="border-input bg-transparent placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 mt-1.5 w-full rounded-md border px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-50"
        />
      </div>

      <div className="flex items-center justify-between gap-3 pt-2">
        <span
          role="status"
          aria-live="polite"
          className={`pop text-xs ${
            statusMessage === "Saved"
              ? "text-emerald-600"
              : "text-muted-foreground"
          }`}
        >
          {statusMessage}
        </span>
        <Button type="submit" disabled={submitting} aria-busy={submitting}>
          {submitting && <Spinner size="sm" />}
          {submitting ? "Creating…" : "Create loan"}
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
  min,
  step,
  onValue,
}: {
  label: string;
  name: string;
  type?: string;
  error?: string;
  defaultValue?: string;
  required?: boolean;
  placeholder?: string;
  min?: string;
  step?: string;
  onValue?: (v: string) => void;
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
        min={min}
        step={step}
        onChange={onValue ? (e) => onValue(e.target.value) : undefined}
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
  onValue,
}: {
  label: string;
  name: string;
  options: Option[];
  defaultValue?: string;
  error?: string;
  required?: boolean;
  onValue?: (v: string) => void;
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
      <Select
        value={value}
        onValueChange={(v) => {
          setValue(v);
          onValue?.(v);
        }}
      >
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