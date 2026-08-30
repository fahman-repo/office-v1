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

export function CustomerForm({
  initial,
  mode = "create",
  onDone,
}: {
  initial?: {
    id: string;
    name: string;
    email: string;
    company: string | null;
    phone: string | null;
    status: "active" | "inactive" | "churned";
  };
  mode?: "create" | "edit";
  onDone?: () => void;
}) {
  const router = useRouter();
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [status, setStatus] = React.useState<"active" | "inactive" | "churned">(
    initial?.status ?? "active",
  );

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);

    setError(null);
    setSubmitting(true);

    const name = String(data.get("name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    const company = String(data.get("company") ?? "").trim();
    const phone = String(data.get("phone") ?? "").trim();

    const payload =
      mode === "create"
        ? {
            name,
            email,
            company: company || null,
            phone: phone || null,
            status,
          }
        : {
            name,
            company: company || null,
            phone: phone || null,
            status,
          };

    try {
      const url = mode === "create" ? "/api/customers" : `/api/customers/${initial!.id}`;
      const method = mode === "create" ? "POST" : "PATCH";
      const res = await fetch(url, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error?.formErrors?.[0] ?? err.error ?? "Save failed");
      }
      toast.success(mode === "create" ? "Customer created" : "Customer updated", {
        description: name,
      });
      router.refresh();
      if (onDone) onDone();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      setError(msg);
      toast.error("Could not save customer", { description: msg });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="c-name">Name</Label>
        <Input
          id="c-name"
          name="name"
          defaultValue={initial?.name}
          required
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="c-email">Email</Label>
        <Input
          id="c-email"
          name="email"
          type="email"
          defaultValue={initial?.email}
          disabled={mode === "edit"}
          required
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="c-company">Company</Label>
        <Input
          id="c-company"
          name="company"
          defaultValue={initial?.company ?? ""}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="c-phone">Phone</Label>
        <Input
          id="c-phone"
          name="phone"
          type="tel"
          defaultValue={initial?.phone ?? ""}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="c-status">Status</Label>
        <Select
          value={status}
          onValueChange={(v) =>
            setStatus(v as "active" | "inactive" | "churned")
          }
        >
          <SelectTrigger id="c-status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="inactive">Inactive</SelectItem>
            <SelectItem value="churned">Churned</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
      <div className="flex items-center justify-end gap-3 pt-2">
        <Button type="submit" disabled={submitting} aria-busy={submitting}>
          {submitting && <Spinner size="sm" />}
          {submitting
            ? "Saving…"
            : mode === "create"
              ? "Create customer"
              : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
