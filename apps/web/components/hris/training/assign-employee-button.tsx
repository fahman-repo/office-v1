"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type EmployeeOption = { id: string; label: string; subLabel?: string };

export function AssignEmployeeButton({
  trainingId,
  employees,
}: {
  trainingId: string;
  /** All employees NOT already enrolled in this training. */
  employees: EmployeeOption[];
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [employeeId, setEmployeeId] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  async function handleAssign() {
    if (!employeeId) {
      toast.error("Pick an employee");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/training/${trainingId}/enroll`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ employeeId, note: "Assigned by HR." }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error ?? "Could not assign");
      }
      toast.success("Employee assigned", {
        description: "They have been added to the roster.",
      });
      setEmployeeId("");
      setOpen(false);
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      toast.error("Assignment failed", { description: msg });
    } finally {
      setSubmitting(false);
    }
  }

  if (employees.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">
        All employees are already enrolled.
      </p>
    );
  }

  if (!open) {
    return (
      <Button type="button" variant="outline" onClick={() => setOpen(true)}>
        <UserPlus aria-hidden="true" className="size-4" />
        Assign employee
      </Button>
    );
  }
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
      <div className="flex-1 space-y-1.5">
        <Label htmlFor="assign-employee" className="sr-only">
          Pick an employee
        </Label>
        <input type="hidden" name="employeeId" value={employeeId} />
        <Select value={employeeId} onValueChange={setEmployeeId}>
          <SelectTrigger id="assign-employee" className="w-full sm:w-72">
            <SelectValue placeholder="Pick an employee" />
          </SelectTrigger>
          <SelectContent>
            {employees.map((e) => (
              <SelectItem key={e.id} value={e.id}>
                {e.label}
                {e.subLabel ? ` · ${e.subLabel}` : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex items-center gap-2">
        <Button type="button" onClick={handleAssign} disabled={submitting} aria-busy={submitting}>
          {submitting && <Spinner size="sm" label="Assigning" />}
          {submitting ? "Assigning…" : "Assign"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            setOpen(false);
            setEmployeeId("");
          }}
          disabled={submitting}
        >
          Cancel
        </Button>
      </div>
    </div>
  );
}
