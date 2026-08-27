"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { LogIn, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

export function ClockButtons({
  canClockIn,
  canClockOut,
}: {
  canClockIn: boolean;
  canClockOut: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState<"in" | "out" | null>(null);

  async function call(path: "clock-in" | "clock-out") {
    setBusy(path === "clock-in" ? "in" : "out");
    try {
      const res = await fetch(`/api/attendance/${path}`, { method: "POST" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        const msg = typeof data?.error === "string" ? data.error : "Request failed";
        throw new Error(msg);
      }
      toast.success(path === "clock-in" ? "Clocked in" : "Clocked out");
      router.refresh();
    } catch (err) {
      toast.error("Could not record", {
        description: err instanceof Error ? err.message : "Unknown error",
      });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex gap-2">
      <Button
        type="button"
        onClick={() => call("clock-in")}
        disabled={!canClockIn || !!busy}
        aria-busy={busy === "in"}
      >
        {busy === "in" && <Spinner size="sm" />}
        <LogIn aria-hidden="true" className="size-4" />
        Clock in
      </Button>
      <Button
        type="button"
        variant="outline"
        onClick={() => call("clock-out")}
        disabled={!canClockOut || !!busy}
        aria-busy={busy === "out"}
      >
        {busy === "out" && <Spinner size="sm" />}
        <LogOut aria-hidden="true" className="size-4" />
        Clock out
      </Button>
    </div>
  );
}
