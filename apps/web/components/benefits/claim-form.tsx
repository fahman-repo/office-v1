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
import { Checkbox } from "@/components/ui/checkbox";

const CATEGORIES = [
  { id: "medical", label: "Medical" },
  { id: "dental", label: "Dental" },
  { id: "vision", label: "Vision" },
  { id: "pharmacy", label: "Pharmacy" },
  { id: "wellness", label: "Wellness" },
  { id: "other", label: "Other" },
];

export type EnrollmentOption = {
  id: string;
  employeeId: string;
  planName: string;
  planCode: string;
  planCategory: string;
  tierName: string;
};

export function ClaimForm({
  enrollments,
  defaultEmployeeId,
}: {
  enrollments: EnrollmentOption[];
  defaultEmployeeId?: string;
}) {
  const router = useRouter();
  const [submitting, setSubmitting] = React.useState(false);
  const [submitNow, setSubmitNow] = React.useState(true);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const enrollmentId = String(data.get("enrollmentId") ?? "");
    const enrollment = enrollments.find((e) => e.id === enrollmentId);
    if (!enrollment) {
      toast.error("Select an enrollment");
      return;
    }
    const payload = {
      enrollmentId,
      employeeId: enrollment.employeeId,
      category: String(data.get("category") ?? "medical"),
      serviceDate: String(data.get("serviceDate") ?? ""),
      providerName: String(data.get("providerName") ?? "").trim(),
      diagnosisCode: String(data.get("diagnosisCode") ?? "").trim() || null,
      description: String(data.get("description") ?? "").trim() || null,
      amount: Number(String(data.get("amount") ?? "0")) || 0,
      currency: String(data.get("currency") ?? "IDR"),
      submit: submitNow,
    };
    if (!payload.serviceDate || !payload.providerName) {
      toast.error("Service date and provider are required");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/benefits/claims", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Request failed");
      }
      const created = await res.json();
      toast.success(
        submitNow ? "Claim submitted for approval" : "Claim saved as draft",
      );
      router.push(`/dashboard/benefits/claims/${created.id}`);
    } catch (err) {
      toast.error("Could not file claim", {
        description: err instanceof Error ? err.message : "Unknown error",
      });
    } finally {
      setSubmitting(false);
    }
  }

  if (enrollments.length === 0) {
    return (
      <div className="rounded-md border border-dashed p-6 text-sm text-muted-foreground">
        You don&apos;t have any active benefit enrollments. Enroll in a plan
        first before filing a claim.
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 p-1">
      <div className="space-y-1.5">
        <Label htmlFor="cl-enrollmentId">Enrollment</Label>
        <Select
          name="enrollmentId"
          defaultValue={
            defaultEmployeeId
              ? enrollments.find((e) => e.employeeId === defaultEmployeeId)?.id
              : enrollments[0]?.id
          }
          required
        >
          <SelectTrigger id="cl-enrollmentId">
            <SelectValue placeholder="Select an enrollment" />
          </SelectTrigger>
          <SelectContent>
            {enrollments.map((e) => (
              <SelectItem key={e.id} value={e.id}>
                {e.planName} — {e.tierName}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="cl-category">Category</Label>
          <Select name="category" defaultValue="medical">
            <SelectTrigger id="cl-category">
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
          <Label htmlFor="cl-serviceDate">Service date</Label>
          <Input
            id="cl-serviceDate"
            name="serviceDate"
            type="date"
            required
            defaultValue={new Date().toISOString().slice(0, 10)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cl-providerName">Provider</Label>
          <Input
            id="cl-providerName"
            name="providerName"
            placeholder="St. Mary's Clinic"
            required
          />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="cl-diagnosisCode">Diagnosis code (optional)</Label>
          <Input id="cl-diagnosisCode" name="diagnosisCode" placeholder="J06.9" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cl-amount">Amount</Label>
          <Input
            id="cl-amount"
            name="amount"
            type="number"
            min="0"
            step="0.01"
            required
            defaultValue="0"
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="cl-description">Description</Label>
        <Input
          id="cl-description"
          name="description"
          placeholder="Routine consultation and labs"
        />
      </div>
      <div className="flex items-center gap-2">
        <Checkbox
          id="cl-submitNow"
          checked={submitNow}
          onCheckedChange={(v) => setSubmitNow(v === true)}
        />
        <Label htmlFor="cl-submitNow" className="text-sm">
          Submit for approval immediately (uncheck to save as draft)
        </Label>
      </div>
      <div className="flex justify-end pt-2">
        <Button type="submit" disabled={submitting}>
          {submitting && <Spinner aria-hidden="true" />}
          {submitting
            ? submitNow
              ? "Submitting…"
              : "Saving…"
            : submitNow
              ? "Submit claim"
              : "Save draft"}
        </Button>
      </div>
    </form>
  );
}
