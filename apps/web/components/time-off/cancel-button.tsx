"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

export function CancelButton({ kind, id }: { kind: "permit" | "leave"; id: string }) {
  const router = useRouter();
  const [submitting, setSubmitting] = React.useState(false);

  async function cancel() {
    if (typeof window !== "undefined" && !window.confirm("Cancel this request?")) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/${kind}s/${id}/cancel`, { method: "POST" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        const msg = typeof data?.error === "string" ? data.error : "Request failed";
        throw new Error(msg);
      }
      toast.success("Request cancelled");
      router.refresh();
    } catch (err) {
      toast.error("Could not cancel", {
        description: err instanceof Error ? err.message : "Unknown error",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex justify-end">
      <Button
        type="button"
        variant="outline"
        disabled={submitting}
        onClick={cancel}
        className="text-destructive"
      >
        {submitting && <Spinner size="sm" />}
        Cancel request
      </Button>
    </div>
  );
}
