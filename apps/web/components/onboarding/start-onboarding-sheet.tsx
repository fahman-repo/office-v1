"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employee: { id: string; firstName: string; lastName: string } | null;
  templates: { id: string; name: string }[];
};

const NONE = "__none__";

export function StartOnboardingSheet({
  open,
  onOpenChange,
  employee,
  templates,
}: Props) {
  const router = useRouter();
  const [templateId, setTemplateId] = React.useState<string>(NONE);
  const [busy, setBusy] = React.useState(false);

  function handleOpenChange(next: boolean) {
    if (!next) setTemplateId(NONE);
    onOpenChange(next);
  }

  async function handleStart() {
    if (!employee) return;
    setBusy(true);
    try {
      const res = await fetch("/api/onboarding/plans", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          employeeId: employee.id,
          templateId: templateId === NONE ? null : templateId,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error ?? "Failed to start onboarding");
      }
      const out = await res.json();
      toast.success("Onboarding started", {
        description: `${employee.firstName} ${employee.lastName} is now onboarding.`,
      });
      onOpenChange(false);
      const planId = out?.data?.id as string | undefined;
      if (planId) {
        router.push(`/dashboard/onboarding/plans/${planId}`);
      } else {
        router.refresh();
      }
    } catch (err) {
      toast.error("Could not start onboarding", {
        description: err instanceof Error ? err.message : "Unknown error",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Start onboarding</SheetTitle>
          <SheetDescription>
            {employee
              ? `Pick a template for ${employee.firstName} ${employee.lastName}. A default set of tasks will be used if you skip the template.`
              : "Pick a template for the new hire."}
          </SheetDescription>
        </SheetHeader>
        <div className="mt-4 space-y-3 px-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium" htmlFor="start-tpl">
              Template
            </label>
            <Select value={templateId} onValueChange={setTemplateId}>
              <SelectTrigger id="start-tpl">
                <SelectValue placeholder="Default tasks" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>Default tasks (no template)</SelectItem>
                {templates.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <SheetFooter className="mt-6">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={busy}
          >
            Cancel
          </Button>
          <Button onClick={handleStart} disabled={busy || !employee}>
            {busy && <Spinner size="sm" />}
            Start onboarding
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
