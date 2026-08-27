"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Spinner } from "@/components/ui/spinner";
import { PermissionsMatrix } from "@/components/admin/permissions-matrix";
import type { ResourceAction } from "@/lib/permissions/catalog";

export function AccessRoleForm({
  initial,
  mode = "create",
  onDone,
}: {
  initial?: {
    id: string;
    name: string;
    description: string | null;
    isSystem: boolean;
    permissions: ResourceAction[];
  };
  mode?: "create" | "edit";
  onDone?: () => void;
}) {
  const router = useRouter();
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [permissions, setPermissions] = React.useState<ResourceAction[]>(
    initial?.permissions ?? [],
  );

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = {
      name: String(data.get("name") ?? "").trim(),
      description: String(data.get("description") ?? "").trim() || null,
      permissions,
    };
    if (!payload.name) {
      setError("Name is required.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const url =
        mode === "create" ? "/api/access-roles" : `/api/access-roles/${initial!.id}`;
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
      toast.success(mode === "create" ? "Access role created" : "Access role updated", {
        description: payload.name,
      });
      router.refresh();
      if (onDone) onDone();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      setError(msg);
      toast.error("Could not save access role", { description: msg });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="ar-name">Name</Label>
        <Input
          id="ar-name"
          name="name"
          defaultValue={initial?.name}
          disabled={initial?.isSystem}
          required
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="ar-desc">Description</Label>
        <Textarea
          id="ar-desc"
          name="description"
          defaultValue={initial?.description ?? ""}
          rows={2}
        />
      </div>

      <div className="space-y-2">
        <span className="text-sm font-medium">Permissions</span>
        <PermissionsMatrix value={permissions} onChange={setPermissions} />
      </div>

      {error && <p className="text-xs text-destructive">{error}</p>}
      <div className="flex items-center justify-end gap-3 pt-2">
        <Button type="submit" disabled={submitting} aria-busy={submitting}>
          {submitting && <Spinner size="sm" />}
          {submitting
            ? "Saving…"
            : mode === "create"
              ? "Create role"
              : "Save changes"}
        </Button>
      </div>
    </form>
  );
}