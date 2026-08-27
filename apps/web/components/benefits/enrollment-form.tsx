"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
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

export type EmployeeOption = { id: string; name: string; email: string };
export type PlanOption = {
  id: string;
  name: string;
  code: string;
  category: string;
  status: string;
  tiers: Array<{ id: string; name: string; monthlyPremium: number }>;
};

type DependentDraft = {
  fullName: string;
  relationship: "spouse" | "child" | "other";
  dateOfBirth: string;
  gender: string;
  idNumber: string;
};

const RELATIONSHIPS = [
  { id: "spouse", label: "Spouse" },
  { id: "child", label: "Child" },
  { id: "other", label: "Other" },
];

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function EnrollmentForm({
  employees,
  plans,
}: {
  employees: EmployeeOption[];
  plans: PlanOption[];
}) {
  const router = useRouter();
  const [submitting, setSubmitting] = React.useState(false);
  const [selectedPlanId, setSelectedPlanId] = React.useState<string>(
    plans[0]?.id ?? "",
  );
  const [dependents, setDependents] = React.useState<DependentDraft[]>([]);

  const selectedPlan = plans.find((p) => p.id === selectedPlanId);
  const activePlans = plans.filter((p) => p.status === "active");

  function addDependent() {
    setDependents((prev) => [
      ...prev,
      {
        fullName: "",
        relationship: "spouse",
        dateOfBirth: "",
        gender: "",
        idNumber: "",
      },
    ]);
  }

  function updateDependent(idx: number, patch: Partial<DependentDraft>) {
    setDependents((prev) =>
      prev.map((d, i) => (i === idx ? { ...d, ...patch } : d)),
    );
  }

  function removeDependent(idx: number) {
    setDependents((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const employeeId = String(data.get("employeeId") ?? "");
    const planId = String(data.get("planId") ?? "");
    const tierId = String(data.get("tierId") ?? "");
    const effectiveDate = String(data.get("effectiveDate") ?? "");
    const endDate = String(data.get("endDate") ?? "");
    if (!employeeId || !planId || !tierId || !effectiveDate) {
      toast.error("Please complete all required fields");
      return;
    }
    const payload = {
      employeeId,
      planId,
      tierId,
      effectiveDate,
      endDate: endDate || null,
      notes: String(data.get("notes") ?? "").trim() || null,
      dependents: dependents
        .filter((d) => d.fullName.trim().length > 0)
        .map((d) => ({
          fullName: d.fullName.trim(),
          relationship: d.relationship,
          dateOfBirth: d.dateOfBirth || null,
          gender: d.gender || null,
          idNumber: d.idNumber || null,
        })),
    };

    setSubmitting(true);
    try {
      const res = await fetch("/api/benefits/enrollments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Request failed");
      }
      const created = await res.json();
      toast.success("Enrollment created");
      router.push(`/dashboard/benefits/enrollments/${created.id}`);
    } catch (err) {
      toast.error("Could not create enrollment", {
        description: err instanceof Error ? err.message : "Unknown error",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 p-1">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="enr-employeeId">Employee</Label>
          <Select name="employeeId" required>
            <SelectTrigger id="enr-employeeId">
              <SelectValue placeholder="Select an employee" />
            </SelectTrigger>
            <SelectContent>
              {employees.map((e) => (
                <SelectItem key={e.id} value={e.id}>
                  {e.name} — {e.email}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="enr-planId">Plan</Label>
          <Select
            name="planId"
            value={selectedPlanId}
            onValueChange={setSelectedPlanId}
            required
          >
            <SelectTrigger id="enr-planId">
              <SelectValue placeholder="Select a plan" />
            </SelectTrigger>
            <SelectContent>
              {activePlans.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name} ({p.code})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="enr-tierId">Tier</Label>
          <Select name="tierId" required>
            <SelectTrigger id="enr-tierId">
              <SelectValue placeholder="Select a tier" />
            </SelectTrigger>
            <SelectContent>
              {selectedPlan?.tiers.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.name} — ${t.monthlyPremium}/mo
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="enr-effectiveDate">Effective date</Label>
          <Input
            id="enr-effectiveDate"
            name="effectiveDate"
            type="date"
            defaultValue={todayIso()}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="enr-endDate">End date (optional)</Label>
          <Input id="enr-endDate" name="endDate" type="date" />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="enr-notes">Notes</Label>
        <Input
          id="enr-notes"
          name="notes"
          placeholder="Re-enrolled for new plan year."
        />
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label>Dependents</Label>
          <Button type="button" size="sm" variant="outline" onClick={addDependent}>
            <Plus aria-hidden="true" className="size-3.5" />
            Add dependent
          </Button>
        </div>
        {dependents.length === 0 ? (
          <p className="rounded-md border border-dashed p-3 text-sm text-muted-foreground">
            No dependents yet. Add a spouse or child covered under this plan.
          </p>
        ) : (
          <div className="space-y-2">
            {dependents.map((d, idx) => (
              <div
                key={idx}
                className="grid grid-cols-12 items-end gap-2 rounded-md border p-2"
              >
                <div className="col-span-4 space-y-1">
                  <Label className="text-xs" htmlFor={`dep-name-${idx}`}>
                    Full name
                  </Label>
                  <Input
                    id={`dep-name-${idx}`}
                    value={d.fullName}
                    onChange={(e) =>
                      updateDependent(idx, { fullName: e.target.value })
                    }
                  />
                </div>
                <div className="col-span-2 space-y-1">
                  <Label className="text-xs" htmlFor={`dep-rel-${idx}`}>
                    Relationship
                  </Label>
                  <Select
                    value={d.relationship}
                    onValueChange={(v) =>
                      updateDependent(idx, {
                        relationship: v as DependentDraft["relationship"],
                      })
                    }
                  >
                    <SelectTrigger id={`dep-rel-${idx}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {RELATIONSHIPS.map((r) => (
                        <SelectItem key={r.id} value={r.id}>
                          {r.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="col-span-2 space-y-1">
                  <Label className="text-xs" htmlFor={`dep-dob-${idx}`}>
                    DOB
                  </Label>
                  <Input
                    id={`dep-dob-${idx}`}
                    type="date"
                    value={d.dateOfBirth}
                    onChange={(e) =>
                      updateDependent(idx, { dateOfBirth: e.target.value })
                    }
                  />
                </div>
                <div className="col-span-2 space-y-1">
                  <Label className="text-xs" htmlFor={`dep-gender-${idx}`}>
                    Gender
                  </Label>
                  <Input
                    id={`dep-gender-${idx}`}
                    value={d.gender}
                    onChange={(e) =>
                      updateDependent(idx, { gender: e.target.value })
                    }
                  />
                </div>
                <div className="col-span-1 flex justify-end">
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label={`Remove dependent ${idx + 1}`}
                    onClick={() => removeDependent(idx)}
                  >
                    <Trash2 aria-hidden="true" className="size-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <Button type="submit" disabled={submitting}>
          {submitting && <Spinner aria-hidden="true" />}
          {submitting ? "Enrolling…" : "Enroll employee"}
        </Button>
      </div>
    </form>
  );
}
