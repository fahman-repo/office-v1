"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Spinner } from "@/components/ui/spinner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type PermissionRoleOption = { id: string; name: string };

export function UserForm({
  initial,
  roles,
  mode = "create",
  onDone,
}: {
  initial?: {
    id: string;
    name: string;
    email: string;
    role: "admin" | "member" | "viewer";
    permissionRoleId: string | null;
    mustResetPassword: boolean;
  };
  roles: PermissionRoleOption[];
  mode?: "create" | "edit";
  onDone?: () => void;
}) {
  const router = useRouter();
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [role, setRole] = React.useState<string>(initial?.role ?? "member");
  const [permissionRoleId, setPermissionRoleId] = React.useState<string>(
    initial?.permissionRoleId ?? "",
  );
  const [mustReset, setMustReset] = React.useState<boolean>(
    initial?.mustResetPassword ?? true,
  );

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);

    if (mode === "create") {
      const password = String(data.get("password") ?? "");
      if (password.length < 8) {
        setError("Temporary password must be at least 8 characters.");
        return;
      }
    }

    setError(null);
    setSubmitting(true);

    const payload =
      mode === "create"
        ? {
            name: String(data.get("name") ?? "").trim(),
            email: String(data.get("email") ?? "").trim(),
            role,
            permissionRoleId: permissionRoleId || null,
            temporaryPassword: String(data.get("password") ?? ""),
            mustResetPassword: mustReset,
          }
        : {
            name: String(data.get("name") ?? "").trim(),
            role,
            permissionRoleId: permissionRoleId || null,
            ...(initial?.mustResetPassword === mustReset
              ? {}
              : { mustResetPassword: mustReset }),
          };

    try {
      const url = mode === "create" ? "/api/users" : `/api/users/${initial!.id}`;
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
      toast.success(mode === "create" ? "User created" : "User updated", {
        description: String(data.get("name") ?? "").trim(),
      });
      router.refresh();
      if (onDone) onDone();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      setError(msg);
      toast.error("Could not save user", { description: msg });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="u-name">Full name</Label>
        <Input
          id="u-name"
          name="name"
          defaultValue={initial?.name}
          required
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="u-email">Email</Label>
        <Input
          id="u-email"
          name="email"
          type="email"
          defaultValue={initial?.email}
          disabled={mode === "edit"}
          required
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="u-role">Account role</Label>
        <Select value={role} onValueChange={setRole}>
          <SelectTrigger id="u-role">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="admin">Admin (full access)</SelectItem>
            <SelectItem value="member">Member</SelectItem>
            <SelectItem value="viewer">Viewer</SelectItem>
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">
          Admins bypass all permission checks. Members and viewers use their
          access role below.
        </p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="u-pr">Access role</Label>
        <Select
          value={permissionRoleId}
          onValueChange={setPermissionRoleId}
          disabled={role === "admin"}
        >
          <SelectTrigger id="u-pr">
            <SelectValue placeholder="Select access role" />
          </SelectTrigger>
          <SelectContent>
            {roles.map((r) => (
              <SelectItem key={r.id} value={r.id}>
                {r.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {mode === "create" && (
        <div className="space-y-1.5">
          <Label htmlFor="u-pw">Temporary password</Label>
          <Input id="u-pw" name="password" type="password" minLength={8} required />
        </div>
      )}
      <div className="flex items-center gap-2">
        <Checkbox
          id="u-reset"
          checked={mustReset}
          onCheckedChange={(v) => setMustReset(!!v)}
        />
        <Label htmlFor="u-reset" className="font-normal">
          {mode === "create"
            ? "Require password change on first sign-in"
            : "Force password reset on next sign-in"}
        </Label>
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
      <div className="flex items-center justify-end gap-3 pt-2">
        <Button type="submit" disabled={submitting} aria-busy={submitting}>
          {submitting && <Spinner size="sm" />}
          {submitting
            ? "Saving…"
            : mode === "create"
              ? "Create user"
              : "Save changes"}
        </Button>
      </div>
    </form>
  );
}