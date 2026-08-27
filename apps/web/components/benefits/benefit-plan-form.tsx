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

const CATEGORIES = [
  { id: "health", label: "Health" },
  { id: "dental", label: "Dental" },
  { id: "vision", label: "Vision" },
  { id: "life", label: "Life" },
  { id: "disability", label: "Disability" },
  { id: "wellness", label: "Wellness" },
  { id: "other", label: "Other" },
];

const STATUSES = [
  { id: "draft", label: "Draft" },
  { id: "active", label: "Active" },
  { id: "suspended", label: "Suspended" },
  { id: "archived", label: "Archived" },
];

type TierDraft = {
  name: string;
  monthlyPremium: string;
  employeeContributionPct: string;
  sortOrder: number;
};

const DEFAULT_TIERS: TierDraft[] = [
  { name: "Employee only", monthlyPremium: "0", employeeContributionPct: "100", sortOrder: 0 },
  { name: "Employee + Spouse", monthlyPremium: "0", employeeContributionPct: "100", sortOrder: 1 },
  { name: "Family", monthlyPremium: "0", employeeContributionPct: "100", sortOrder: 2 },
];

export function BenefitPlanForm({ onDone }: { onDone?: () => void }) {
  const router = useRouter();
  const [submitting, setSubmitting] = React.useState(false);
  const [tiers, setTiers] = React.useState<TierDraft[]>(DEFAULT_TIERS);

  function updateTier(idx: number, patch: Partial<TierDraft>) {
    setTiers((prev) => prev.map((t, i) => (i === idx ? { ...t, ...patch } : t)));
  }

  function addTier() {
    setTiers((prev) => [
      ...prev,
      {
        name: "",
        monthlyPremium: "0",
        employeeContributionPct: "100",
        sortOrder: prev.length,
      },
    ]);
  }

  function removeTier(idx: number) {
    setTiers((prev) =>
      prev.filter((_, i) => i !== idx).map((t, i) => ({ ...t, sortOrder: i })),
    );
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const payload = {
      name: String(data.get("name") ?? "").trim(),
      code: String(data.get("code") ?? "").trim().toUpperCase(),
      category: String(data.get("category") ?? "other"),
      description: String(data.get("description") ?? "").trim() || null,
      provider: String(data.get("provider") ?? "").trim() || null,
      status: String(data.get("status") ?? "active"),
      coverageAmount:
        Number(String(data.get("coverageAmount") ?? "").trim() || 0) || null,
      tiers: tiers
        .filter((t) => t.name.trim().length > 0)
        .map((t) => ({
          name: t.name.trim(),
          monthlyPremium: Number(t.monthlyPremium) || 0,
          currency: "IDR",
          employeeContributionPct: Number(t.employeeContributionPct) || 100,
          sortOrder: t.sortOrder,
        })),
    };
    if (!payload.name || !payload.code) {
      toast.error("Name and code are required");
      return;
    }
    if (payload.tiers.length === 0) {
      toast.error("Add at least one tier");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/benefits/plans", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Request failed");
      }
      toast.success("Plan created", { description: payload.name });
      onDone?.();
      router.refresh();
    } catch (err) {
      toast.error("Could not create plan", {
        description: err instanceof Error ? err.message : "Unknown error",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 p-1">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="bp-name">Plan name</Label>
          <Input
            id="bp-name"
            name="name"
            placeholder="Premier Health PPO"
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="bp-code">Code</Label>
          <Input
            id="bp-code"
            name="code"
            placeholder="HLTH-PPO-PREM"
            required
          />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="bp-category">Category</Label>
          <Select name="category" defaultValue="health">
            <SelectTrigger id="bp-category">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CATEGORIES.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="bp-status">Status</Label>
          <Select name="status" defaultValue="active">
            <SelectTrigger id="bp-status">
              <SelectValue />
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
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="bp-provider">Provider</Label>
          <Input id="bp-provider" name="provider" placeholder="BlueShield" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="bp-coverageAmount">Coverage amount (USD)</Label>
          <Input
            id="bp-coverageAmount"
            name="coverageAmount"
            type="number"
            min="0"
            step="1000"
            placeholder="500000"
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="bp-description">Description</Label>
        <Input
          id="bp-description"
          name="description"
          placeholder="Comprehensive PPO health plan with broad network…"
        />
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label>Tiers</Label>
          <Button type="button" size="sm" variant="outline" onClick={addTier}>
            <Plus aria-hidden="true" className="size-3.5" />
            Add tier
          </Button>
        </div>
        <div className="space-y-2">
          {tiers.map((t, idx) => (
            <div
              key={idx}
              className="grid grid-cols-12 items-end gap-2 rounded-md border p-2"
            >
              <div className="col-span-5 space-y-1">
                <Label className="text-xs" htmlFor={`tier-name-${idx}`}>
                  Name
                </Label>
                <Input
                  id={`tier-name-${idx}`}
                  value={t.name}
                  onChange={(e) => updateTier(idx, { name: e.target.value })}
                />
              </div>
              <div className="col-span-3 space-y-1">
                <Label className="text-xs" htmlFor={`tier-premium-${idx}`}>
                  Premium (USD)
                </Label>
                <Input
                  id={`tier-premium-${idx}`}
                  type="number"
                  min="0"
                  step="1"
                  value={t.monthlyPremium}
                  onChange={(e) =>
                    updateTier(idx, { monthlyPremium: e.target.value })
                  }
                />
              </div>
              <div className="col-span-3 space-y-1">
                <Label className="text-xs" htmlFor={`tier-pct-${idx}`}>
                  EE share %
                </Label>
                <Input
                  id={`tier-pct-${idx}`}
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  value={t.employeeContributionPct}
                  onChange={(e) =>
                    updateTier(idx, {
                      employeeContributionPct: e.target.value,
                    })
                  }
                />
              </div>
              <div className="col-span-1 flex justify-end">
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  onClick={() => removeTier(idx)}
                  aria-label={`Remove tier ${t.name}`}
                  disabled={tiers.length <= 1}
                >
                  <Trash2 aria-hidden="true" className="size-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <Button type="submit" disabled={submitting}>
          {submitting && <Spinner aria-hidden="true" />}
          {submitting ? "Creating…" : "Create plan"}
        </Button>
      </div>
    </form>
  );
}
