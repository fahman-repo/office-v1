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

type CarpoolFormProps = {
  requesterOptions?: EmployeeRef[];
  defaultRequesterId?: string;
  onDone?: () => void;
};

type FormErrors = Partial<
  Record<
    | "requesterId"
    | "purpose"
    | "customPurpose"
    | "pickupLocation"
    | "dropoffLocation"
    | "pickupAt"
    | "passengerCount"
    | "driverLicenseNumber"
    | "estimatedRideHailingCost",
    string
  >
>;

const NONE = "__none__";

const PURPOSES: Option[] = [
  { id: "client_visit", label: "Client visit" },
  { id: "office_errand", label: "Office errand" },
  { id: "airport_transfer", label: "Airport transfer" },
  { id: "event", label: "Event" },
  { id: "other", label: "Other (specify)" },
];

const MODES: Option[] = [
  { id: "with_driver", label: "Office car with driver" },
  { id: "self_drive", label: "Self-drive" },
  { id: "ride_hailing", label: "Ride-hailing only" },
];

const CURRENCIES: Option[] = [
  { id: "IDR", label: "IDR — Indonesian Rupiah" },
  { id: "USD", label: "USD — US Dollar" },
  { id: "SGD", label: "SGD — Singapore Dollar" },
];

function defaultPickupLocal(): string {
  const d = new Date();
  d.setMinutes(0, 0, 0);
  d.setHours(d.getHours() + 2);
  const tzOffset = d.getTimezoneOffset() * 60_000;
  return new Date(d.getTime() - tzOffset).toISOString().slice(0, 16);
}

export function CarpoolForm({
  requesterOptions = [],
  defaultRequesterId,
  onDone,
}: CarpoolFormProps) {
  const router = useRouter();
  const [errors, setErrors] = React.useState<FormErrors>({});
  const [submitting, setSubmitting] = React.useState(false);
  const [statusMessage, setStatusMessage] = React.useState("");
  const [mode, setMode] = React.useState<string>("with_driver");
  const [purpose, setPurpose] = React.useState<string>("office_errand");
  const [fallbackRideHail, setFallbackRideHail] = React.useState(false);
  const [currency, setCurrency] = React.useState<string>("IDR");

  function validate(
    data: FormData,
    modeValue: string,
    purposeValue: string,
    fallback: boolean,
  ): FormErrors {
    const e: FormErrors = {};
    if (requesterOptions.length > 0) {
      const rid = String(data.get("requesterId") ?? "");
      if (!rid) e.requesterId = "Select the requester.";
    }
    if (!String(data.get("pickupLocation") ?? "").trim()) {
      e.pickupLocation = "Pickup location is required.";
    }
    if (!String(data.get("dropoffLocation") ?? "").trim()) {
      e.dropoffLocation = "Dropoff location is required.";
    }
    if (!String(data.get("pickupAt") ?? "")) {
      e.pickupAt = "Pickup date and time are required.";
    }
    const pax = String(data.get("passengerCount") ?? "").trim();
    if (!pax) e.passengerCount = "Passenger count is required.";
    else if (Number.isNaN(Number(pax)) || Number(pax) < 1) {
      e.passengerCount = "Passenger count must be at least 1.";
    }
    if (modeValue === "self_drive") {
      const lic = String(data.get("driverLicenseNumber") ?? "").trim();
      if (!lic) e.driverLicenseNumber = "Driver license is required for self-drive.";
    }
    if (fallback) {
      const cost = String(data.get("estimatedRideHailingCost") ?? "").trim();
      if (!cost) e.estimatedRideHailingCost = "Estimated cost is required for the ride-hailing fallback.";
      else if (Number.isNaN(Number(cost)) || Number(cost) <= 0) {
        e.estimatedRideHailingCost = "Cost must be greater than 0.";
      }
    }
    if (purposeValue === "other") {
      const cp = String(data.get("customPurpose") ?? "").trim();
      if (!cp) e.customPurpose = "Describe the purpose.";
    }
    return e;
  }

  async function submit(
    event: React.FormEvent<HTMLFormElement>,
    asDraft: boolean,
  ) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const v = validate(data, mode, purpose, fallbackRideHail);
    setErrors(v);
    if (Object.keys(v).length > 0) {
      setStatusMessage("Please correct the highlighted fields.");
      const firstKey = Object.keys(v)[0];
      const el = form.querySelector<HTMLElement>(`[name="${firstKey}"]`);
      if (el) (el as HTMLInputElement).focus();
      return;
    }

    const payload = {
      requesterId: String(
        data.get("requesterId") ?? defaultRequesterId ?? "",
      ),
      purpose: purpose,
      customPurpose:
        purpose === "other"
          ? String(data.get("customPurpose") ?? "").trim() || null
          : null,
      pickupLocation: String(data.get("pickupLocation") ?? "").trim(),
      dropoffLocation: String(data.get("dropoffLocation") ?? "").trim(),
      pickupAt: String(data.get("pickupAt") ?? ""),
      passengerCount: Number(String(data.get("passengerCount") ?? "1")),
      mode: mode,
      fallbackToRideHailing: fallbackRideHail,
      estimatedRideHailingCost: fallbackRideHail
        ? Number(String(data.get("estimatedRideHailingCost") ?? "0"))
        : null,
      currency: currency,
      driverLicenseNumber:
        mode === "self_drive"
          ? String(data.get("driverLicenseNumber") ?? "").trim() || null
          : null,
      notes: String(data.get("notes") ?? "").trim() || null,
      submit: !asDraft,
    };

    setSubmitting(true);
    setStatusMessage(asDraft ? "Saving draft…" : "Submitting…");
    try {
      const res = await fetch("/api/carpool", {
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
      const created = await res.json();
      toast.success(
        asDraft ? "Carpool request saved as draft" : "Carpool request submitted",
        {
          description: `${payload.pickupLocation} → ${payload.dropoffLocation}`,
        },
      );
      setStatusMessage("Saved");
      if (onDone) onDone();
      router.refresh();
      router.push(`/dashboard/carpool/${created.id}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      setStatusMessage("Save failed");
      toast.error("Could not save request", { description: msg });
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
          name="requesterId"
          options={requesterOptions.map((e) => ({
            id: e.id,
            label: `${e.name} — ${e.email}`,
          }))}
          defaultValue={defaultRequesterId ?? requesterOptions[0]?.id}
          error={errors.requesterId}
          required
        />
      )}

      <SelectField
        label="Purpose"
        name="purpose"
        options={PURPOSES}
        value={purpose}
        onChange={setPurpose}
      />
      {purpose === "other" && (
        <Field
          label="Describe the purpose"
          name="customPurpose"
          error={errors.customPurpose}
          placeholder="e.g. Quarterly town hall offsite"
          required
        />
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Pickup location"
          name="pickupLocation"
          error={errors.pickupLocation}
          placeholder="e.g. HQ Lobby"
          required
        />
        <Field
          label="Dropoff location"
          name="dropoffLocation"
          error={errors.dropoffLocation}
          placeholder="e.g. Client office address"
          required
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Pickup date & time"
          name="pickupAt"
          type="datetime-local"
          error={errors.pickupAt}
          defaultValue={defaultPickupLocal()}
          required
        />
        <Field
          label="Passenger count"
          name="passengerCount"
          type="number"
          error={errors.passengerCount}
          defaultValue="1"
          min={1}
          required
        />
      </div>

      <SelectField
        label="Mode"
        name="mode"
        options={MODES}
        value={mode}
        onChange={setMode}
      />

      {mode === "self_drive" && (
        <Field
          label="Driver license number"
          name="driverLicenseNumber"
          error={errors.driverLicenseNumber}
          placeholder="e.g. B 1234 ABC"
          required
        />
      )}

      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <Checkbox
            id="fallbackToRideHailing"
            checked={fallbackRideHail}
            onCheckedChange={(v) => setFallbackRideHail(v === true)}
          />
          <Label htmlFor="fallbackToRideHailing" className="cursor-pointer">
            Fall back to ride-hailing if no office car is available
          </Label>
        </div>
        {fallbackRideHail && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Estimated ride-hailing cost"
              name="estimatedRideHailingCost"
              type="number"
              error={errors.estimatedRideHailingCost}
              placeholder="Amount"
              required
            />
            <SelectField
              label="Currency"
              name="currency"
              options={CURRENCIES}
              value={currency}
              onChange={setCurrency}
            />
          </div>
        )}
      </div>

      <TextAreaField
        label="Notes"
        name="notes"
        placeholder="Anything the ops team should know (optional)"
        rows={3}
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
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={submitting}
            onClick={(e) =>
              submit(e as unknown as React.FormEvent<HTMLFormElement>, true)
            }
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

function Field({
  label,
  name,
  type = "text",
  error,
  defaultValue,
  required,
  placeholder,
  min,
}: {
  label: string;
  name: string;
  type?: string;
  error?: string;
  defaultValue?: string;
  required?: boolean;
  placeholder?: string;
  min?: number;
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
  value: controlledValue,
  onChange,
  error,
  required,
}: {
  label: string;
  name: string;
  options: Option[];
  defaultValue?: string;
  value?: string;
  onChange?: (v: string) => void;
  error?: string;
  required?: boolean;
}) {
  const id = `field-${name}`;
  const errId = `${id}-error`;
  const [internal, setInternal] = React.useState(
    defaultValue ?? options[0]?.id ?? "",
  );
  const isControlled = controlledValue !== undefined;
  const value = isControlled ? controlledValue! : internal;
  function handle(next: string) {
    if (!isControlled) setInternal(next);
    onChange?.(next);
  }
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>
        {label}
        {required && <span className="ml-0.5 text-destructive">*</span>}
      </Label>
      <input type="hidden" name={name} value={value === NONE ? "" : value} />
      <Select value={value} onValueChange={handle}>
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
