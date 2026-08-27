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

const NONE = "__none__";

export function DepartmentForm({
  departments,
  heads,
  initial,
  mode = "create",
  onDone,
}: {
  departments: { id: string; name: string }[];
  heads: { id: string; name: string }[];
  initial?: { id: string; name: string; description: string | null; parentId: string | null; headEmployeeId: string | null };
  mode?: "create" | "edit";
  onDone?: () => void;
}) {
  const router = useRouter();
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [parentId, setParentId] = React.useState(initial?.parentId ?? NONE);
  const [headId, setHeadId] = React.useState(initial?.headEmployeeId ?? NONE);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = {
      name: String(data.get("name") ?? "").trim(),
      description: String(data.get("description") ?? "").trim() || null,
      parentId: parentId === NONE ? null : parentId,
      headEmployeeId: headId === NONE ? null : headId,
    };
    if (!payload.name) {
      setError("Name is required.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const url = mode === "create" ? "/api/departments" : `/api/departments/${initial!.id}`;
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
      toast.success(mode === "create" ? "Department created" : "Department updated", {
        description: payload.name,
      });
      router.refresh();
      if (onDone) onDone();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      setError(msg);
      toast.error("Could not save department", { description: msg });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="d-name">Name</Label>
        <Input id="d-name" name="name" defaultValue={initial?.name} required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="d-desc">Description</Label>
        <Input id="d-desc" name="description" defaultValue={initial?.description ?? ""} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="d-parent">Parent</Label>
        <Select value={parentId} onValueChange={setParentId}>
          <SelectTrigger id="d-parent">
            <SelectValue placeholder="No parent" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NONE}>— No parent —</SelectItem>
            {departments
              .filter((d) => d.id !== initial?.id)
              .map((d) => (
                <SelectItem key={d.id} value={d.id}>
                  {d.name}
                </SelectItem>
              ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="d-head">Department head</Label>
        <Select value={headId} onValueChange={setHeadId}>
          <SelectTrigger id="d-head">
            <SelectValue placeholder="Unassigned" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NONE}>— Unassigned —</SelectItem>
            {heads.map((h) => (
              <SelectItem key={h.id} value={h.id}>
                {h.name}
              </SelectItem>
            ))}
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
              ? "Create department"
              : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
