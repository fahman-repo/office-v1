"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const FUEL_TYPES = [
  { id: "gasoline", label: "Gasoline" },
  { id: "diesel", label: "Diesel" },
  { id: "electric", label: "Electric" },
  { id: "hybrid", label: "Hybrid" },
];

const STATUSES = [
  { id: "available", label: "Available" },
  { id: "in_use", label: "In use" },
  { id: "maintenance", label: "Maintenance" },
  { id: "retired", label: "Retired" },
];

type CarFormProps = {
  initial?: {
    id: string;
    plateNumber: string;
    name: string;
    make: string | null;
    model: string | null;
    year: number | null;
    capacity: number;
    fuelType: string;
    status: string;
    notes: string | null;
  };
  mode?: "create" | "edit";
  onDone?: () => void;
};

export function CarForm({ initial, mode = "create", onDone }: CarFormProps) {
  const router = useRouter();
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [fuelType, setFuelType] = React.useState(
    initial?.fuelType ?? "gasoline",
  );
  const [status, setStatus] = React.useState(initial?.status ?? "available");

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = {
      plateNumber: String(data.get("plateNumber") ?? "").trim(),
      name: String(data.get("name") ?? "").trim(),
      make: String(data.get("make") ?? "").trim() || null,
      model: String(data.get("model") ?? "").trim() || null,
      year: data.get("year") ? Number(data.get("year")) : null,
      capacity: Number(String(data.get("capacity") ?? "4")),
      fuelType,
      status,
      notes: String(data.get("notes") ?? "").trim() || null,
    };
    if (!payload.plateNumber || !payload.name) {
      setError("Plate and name are required.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const url =
        mode === "create" ? "/api/cars" : `/api/cars/${initial!.id}`;
      const method = mode === "create" ? "POST" : "PATCH";
      const res = await fetch(url, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(
          err?.error?.formErrors?.[0] ?? err.error ?? "Save failed",
        );
      }
      toast.success(
        mode === "create" ? "Car added" : "Car updated",
        { description: payload.plateNumber },
      );
      router.refresh();
      if (onDone) onDone();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      setError(msg);
      toast.error("Could not save car", { description: msg });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="car-plate">
            Plate number <span className="text-destructive">*</span>
          </Label>
          <Input
            id="car-plate"
            name="plateNumber"
            defaultValue={initial?.plateNumber}
            placeholder="e.g. B 1234 ABC"
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="car-name">
            Name <span className="text-destructive">*</span>
          </Label>
          <Input
            id="car-name"
            name="name"
            defaultValue={initial?.name}
            placeholder="e.g. Toyota Avanza — Pool A"
            required
          />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="car-make">Make</Label>
          <Input id="car-make" name="make" defaultValue={initial?.make ?? ""} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="car-model">Model</Label>
          <Input
            id="car-model"
            name="model"
            defaultValue={initial?.model ?? ""}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="car-year">Year</Label>
          <Input
            id="car-year"
            name="year"
            type="number"
            defaultValue={initial?.year ?? ""}
            min={1900}
            max={2100}
          />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="car-capacity">Capacity (seats)</Label>
          <Input
            id="car-capacity"
            name="capacity"
            type="number"
            defaultValue={String(initial?.capacity ?? 4)}
            min={1}
            max={50}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="car-fuel">Fuel</Label>
          <input type="hidden" name="fuelType" value={fuelType} />
          <Select value={fuelType} onValueChange={setFuelType}>
            <SelectTrigger id="car-fuel">
              <SelectValue placeholder="Select fuel" />
            </SelectTrigger>
            <SelectContent>
              {FUEL_TYPES.map((f) => (
                <SelectItem key={f.id} value={f.id}>
                  {f.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="car-status">Status</Label>
          <input type="hidden" name="status" value={status} />
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger id="car-status">
              <SelectValue placeholder="Select status" />
            </SelectTrigger>
            <SelectContent>
              {STATUSES.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="car-notes">Notes</Label>
        <Textarea
          id="car-notes"
          name="notes"
          defaultValue={initial?.notes ?? ""}
          rows={2}
          placeholder="Anything ops should know about this car"
        />
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
      <div className="flex items-center justify-end gap-3 pt-2">
        <Button type="submit" disabled={submitting} aria-busy={submitting}>
          {submitting && <Spinner size="sm" />}
          {submitting
            ? "Saving…"
            : mode === "create"
              ? "Add car"
              : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
