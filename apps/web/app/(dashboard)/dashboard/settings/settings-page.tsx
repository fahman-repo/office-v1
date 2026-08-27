"use client";

import * as React from "react";
import { Check } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { LiveRegion } from "@/components/ui/live-region";
import { PageHeader } from "@/components/page-header";
import { ModeToggle } from "@/components/mode-toggle";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type ProfileErrors = {
  name?: string;
  email?: string;
};

const WORKSPACE_NAME = "Acme HQ";

export function SettingsPage() {
  const [errors, setErrors] = React.useState<ProfileErrors>({});
  const [status, setStatus] = React.useState<"idle" | "submitting" | "saved">(
    "idle",
  );
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = React.useState("");
  const [deleting, setDeleting] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);
  const liveRegionRef = React.useRef<HTMLDivElement | null>(null);
  const nameRef = React.useRef<HTMLInputElement | null>(null);
  const emailRef = React.useRef<HTMLInputElement | null>(null);
  const deleteInputRef = React.useRef<HTMLInputElement | null>(null);
  const deleteDialogErrorRef = React.useRef<HTMLParagraphElement | null>(null);

  function validate(data: FormData): ProfileErrors {
    const name = (data.get("name") as string | null)?.trim() ?? "";
    const email = (data.get("email") as string | null)?.trim() ?? "";
    const next: ProfileErrors = {};
    if (!name) next.name = "Enter your name.";
    if (!email) next.email = "Enter your email address.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      next.email = "Enter a valid email address.";
    return next;
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const next = validate(data);
    setErrors(next);
    if (Object.keys(next).length > 0) {
      // Move focus to the first invalid field; that move already announces the
      // problem without needing a separate live-region message.
      const firstInvalid = next.name ? nameRef.current : emailRef.current;
      firstInvalid?.focus();
      return;
    }
    setStatus("submitting");
    if (liveRegionRef.current) {
      liveRegionRef.current.textContent = "Saving changes.";
    }
    window.setTimeout(() => {
      setStatus("saved");
      if (liveRegionRef.current) {
        liveRegionRef.current.textContent = "Profile saved.";
      }
    }, 400);
  }

  function openDelete() {
    setDeleteOpen(true);
    setDeleteConfirmText("");
    setDeleteError(null);
  }

  function closeDelete(open: boolean) {
    if (!open) {
      setDeleteConfirmText("");
      setDeleteError(null);
      setDeleting(false);
    }
    setDeleteOpen(open);
  }

  async function handleDelete(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (deleteConfirmText.trim() !== WORKSPACE_NAME) {
      setDeleteError(
        `Type "${WORKSPACE_NAME}" exactly to confirm the deletion.`,
      );
      deleteInputRef.current?.focus();
      // Move focus to the error message after announcing it.
      window.setTimeout(() => {
        deleteDialogErrorRef.current?.focus();
      }, 0);
      return;
    }
    setDeleting(true);
    setDeleteError(null);
    // Stand-in for the real destructive API call.
    await new Promise((resolve) => window.setTimeout(resolve, 600));
    if (liveRegionRef.current) {
      liveRegionRef.current.textContent = `Workspace "${WORKSPACE_NAME}" deleted.`;
    }
    setDeleting(false);
    setDeleteOpen(false);
  }

  return (
    <div className="enter-up space-y-6">
      <PageHeader
        title="Settings"
        description="Manage your account preferences and workspace configuration."
      />

      <Card>
        <CardHeader>
          <CardTitle as="h2">Profile</CardTitle>
          <CardDescription>Update your personal information.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            noValidate
            onSubmit={handleSubmit}
            className="space-y-4"
            aria-describedby="profile-form-status"
          >
            <div className="grid gap-2">
              <Label htmlFor="name">Name</Label>
              <Input
                ref={nameRef}
                id="name"
                name="name"
                type="text"
                autoComplete="name"
                defaultValue="Admin User"
                aria-invalid={errors.name ? true : undefined}
                aria-describedby={errors.name ? "name-error" : undefined}
              />
              {errors.name && (
                <p id="name-error" className="text-sm text-destructive">
                  {errors.name}
                </p>
              )}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="email">Email</Label>
              <Input
                ref={emailRef}
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                inputMode="email"
                spellCheck={false}
                defaultValue="admin@office.dev"
                aria-invalid={errors.email ? true : undefined}
                aria-describedby={errors.email ? "email-error" : undefined}
              />
              {errors.email && (
                <p id="email-error" className="text-sm text-destructive">
                  {errors.email}
                </p>
              )}
            </div>
            <div className="flex items-center gap-3">
              <Button
                type="submit"
                disabled={status === "submitting"}
                aria-busy={status === "submitting"}
              >
                {status === "submitting" ? (
                  <>
                    <Spinner size="sm" label="Saving changes" />
                    Saving changes…
                  </>
                ) : (
                  "Save changes"
                )}
              </Button>
              {status === "saved" && (
                <span
                  role="status"
                  className="pop inline-flex items-center gap-1 text-sm text-emerald-600 dark:text-emerald-400"
                >
                  <Check aria-hidden="true" className="size-3.5" />
                  Saved
                </span>
              )}
            </div>
            <LiveRegion id="profile-form-status" ref={liveRegionRef} />
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle as="h2">Appearance</CardTitle>
          <CardDescription>
            Customize how Office looks on this device.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium">Theme</p>
              <p className="text-xs text-muted-foreground">
                Switch between light, dark, or follow system.
              </p>
            </div>
            <div className="self-start sm:self-auto">
              <ModeToggle />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle as="h2">Danger zone</CardTitle>
          <CardDescription>
            Irreversible actions that affect your workspace.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Separator className="mb-4" />
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium">Delete workspace</p>
              <p className="text-xs text-muted-foreground">
                Permanently remove <span className="font-medium">{WORKSPACE_NAME}</span>{" "}
                and all its data. This cannot be undone.
              </p>
            </div>
            <Dialog open={deleteOpen} onOpenChange={closeDelete}>
              <DialogTrigger asChild>
                <Button
                  variant="destructive"
                  className="self-start sm:self-auto"
                  onClick={openDelete}
                >
                  Delete workspace
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Delete this workspace?</DialogTitle>
                  <DialogDescription>
                    <span className="block">
                      This permanently removes <strong>{WORKSPACE_NAME}</strong>{" "}
                      and every record it owns. There is no undo.
                    </span>
                    <span className="mt-2 block">
                      Type the workspace name to confirm.
                    </span>
                  </DialogDescription>
                </DialogHeader>
                <form
                  onSubmit={handleDelete}
                  className="space-y-3"
                  aria-describedby={
                    deleteError ? "delete-dialog-error" : undefined
                  }
                >
                  <Label htmlFor="delete-confirm" className="sr-only">
                    Workspace name
                  </Label>
                  <Input
                    ref={deleteInputRef}
                    id="delete-confirm"
                    name="delete-confirm"
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder={WORKSPACE_NAME}
                    value={deleteConfirmText}
                    onChange={(event) => {
                      setDeleteConfirmText(event.target.value);
                      if (deleteError) setDeleteError(null);
                    }}
                    aria-invalid={deleteError ? true : undefined}
                    aria-describedby={
                      deleteError ? "delete-dialog-error" : undefined
                    }
                    disabled={deleting}
                  />
                  {deleteError && (
                    <p
                      id="delete-dialog-error"
                      ref={deleteDialogErrorRef}
                      tabIndex={-1}
                      className="text-sm text-destructive focus:outline-none"
                    >
                      {deleteError}
                    </p>
                  )}
                  <DialogFooter className="gap-2 sm:gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => closeDelete(false)}
                      disabled={deleting}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      variant="destructive"
                      disabled={
                        deleting || deleteConfirmText.trim() !== WORKSPACE_NAME
                      }
                      aria-busy={deleting}
                    >
                      {deleting ? (
                        <>
                          <Spinner size="sm" label="Deleting workspace" />
                          Deleting workspace…
                        </>
                      ) : (
                        "Delete workspace"
                      )}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
