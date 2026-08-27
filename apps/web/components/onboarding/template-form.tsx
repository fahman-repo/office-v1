"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Trash2, ArrowUp, ArrowDown, GripVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Spinner } from "@/components/ui/spinner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type Option = { id: string; label: string };
type TrainingOption = { id: string; label: string };

type DraftTask = {
  tempId: string;
  title: string;
  description: string;
  category: string;
  ownerRole: string;
  dueOffsetDays: number;
  trainingId: string;
};

type InitialTask = {
  id?: string;
  title: string;
  description: string | null;
  category: string;
  ownerRole: string;
  dueOffsetDays: number;
  trainingId: string | null;
};

type TemplateFormProps = {
  mode: "create" | "edit";
  initial?: {
    id: string;
    name: string;
    description: string | null;
    departmentId: string | null;
    estimatedDays: number | null;
    tasks: InitialTask[];
  };
  departments: Option[];
  trainings: TrainingOption[];
};

const CATEGORIES = [
  { id: "paperwork", label: "Paperwork" },
  { id: "equipment", label: "Equipment" },
  { id: "training", label: "Training" },
  { id: "meeting", label: "Meeting" },
  { id: "access", label: "Access" },
  { id: "other", label: "Other" },
];
const OWNERS = [
  { id: "hr", label: "HR" },
  { id: "manager", label: "Manager" },
  { id: "employee", label: "Employee" },
];
const NONE = "__none__";

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

function emptyTask(): DraftTask {
  return {
    tempId: uid(),
    title: "",
    description: "",
    category: "other",
    ownerRole: "hr",
    dueOffsetDays: 0,
    trainingId: "",
  };
}

export function TemplateForm({
  mode,
  initial,
  departments,
  trainings,
}: TemplateFormProps) {
  const router = useRouter();
  const [name, setName] = React.useState(initial?.name ?? "");
  const [description, setDescription] = React.useState(
    initial?.description ?? "",
  );
  const [departmentId, setDepartmentId] = React.useState(
    initial?.departmentId ?? NONE,
  );
  const [estimatedDays, setEstimatedDays] = React.useState(
    initial?.estimatedDays != null ? String(initial.estimatedDays) : "",
  );
  const [tasks, setTasks] = React.useState<DraftTask[]>(
    initial?.tasks
      ? initial.tasks.map((t) => ({
          tempId: uid(),
          title: t.title,
          description: t.description ?? "",
          category: t.category,
          ownerRole: t.ownerRole,
          dueOffsetDays: t.dueOffsetDays,
          trainingId: t.trainingId ?? "",
        }))
      : [emptyTask()],
  );
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [busy, setBusy] = React.useState(false);
  const [status, setStatus] = React.useState("");

  function setTaskField<K extends keyof DraftTask>(
    tempId: string,
    key: K,
    value: DraftTask[K],
  ) {
    setTasks((prev) =>
      prev.map((t) => (t.tempId === tempId ? { ...t, [key]: value } : t)),
    );
  }
  function moveTask(tempId: string, dir: -1 | 1) {
    setTasks((prev) => {
      const idx = prev.findIndex((t) => t.tempId === tempId);
      if (idx < 0) return prev;
      const next = idx + dir;
      if (next < 0 || next >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(next, 0, moved);
      return copy;
    });
  }
  function removeTask(tempId: string) {
    setTasks((prev) =>
      prev.length <= 1 ? prev : prev.filter((t) => t.tempId !== tempId),
    );
  }

  function validate(): Record<string, string> {
    const e: Record<string, string> = {};
    if (!name.trim()) e.name = "Name is required.";
    if (tasks.length === 0) e.tasks = "Add at least one task.";
    tasks.forEach((t, i) => {
      if (!t.title.trim()) e[`task-${i}-title`] = "Title is required.";
      if (t.dueOffsetDays < 0 || t.dueOffsetDays > 365)
        e[`task-${i}-offset`] = "Offset must be 0–365 days.";
      if (t.category === "training" && !t.trainingId)
        e[`task-${i}-training`] = "Pick a training session.";
    });
    return e;
  }

  async function handleSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    const v = validate();
    setErrors(v);
    if (Object.keys(v).length > 0) {
      setStatus("Please correct the highlighted fields.");
      return;
    }
    const payload = {
      name: name.trim(),
      description: description.trim() || null,
      departmentId: departmentId === NONE ? null : departmentId,
      estimatedDays: estimatedDays ? Number(estimatedDays) : null,
      tasks: tasks.map((t) => ({
        title: t.title.trim(),
        description: t.description.trim() || null,
        category: t.category,
        ownerRole: t.ownerRole,
        dueOffsetDays: Number(t.dueOffsetDays) || 0,
        trainingId: t.category === "training" ? t.trainingId || null : null,
      })),
    };
    setBusy(true);
    setStatus("Saving…");
    try {
      const url =
        mode === "create"
          ? "/api/onboarding/templates"
          : `/api/onboarding/templates/${initial!.id}`;
      const method = mode === "create" ? "POST" : "PATCH";
      const res = await fetch(url, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        const msg =
          err?.error && typeof err.error === "string"
            ? err.error
            : "Save failed";
        throw new Error(msg);
      }
      toast.success(mode === "create" ? "Template created" : "Template updated");
      setStatus("Saved");
      router.push("/dashboard/onboarding/templates");
      router.refresh();
    } catch (err) {
      setStatus("Save failed");
      toast.error("Could not save template", {
        description: err instanceof Error ? err.message : "Unknown error",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <div className="space-y-1.5">
        <Label htmlFor="tpl-name">
          Name<span className="ml-0.5 text-destructive">*</span>
        </Label>
        <Input
          id="tpl-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-invalid={!!errors.name}
          required
        />
        {errors.name && (
          <p className="text-xs text-destructive">{errors.name}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="tpl-desc">Description</Label>
        <Textarea
          id="tpl-desc"
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>Department</Label>
          <Select value={departmentId} onValueChange={setDepartmentId}>
            <SelectTrigger>
              <SelectValue placeholder="Any department" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE}>Any department</SelectItem>
              {departments.map((d) => (
                <SelectItem key={d.id} value={d.id}>
                  {d.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="tpl-eta">Estimated days to complete</Label>
          <Input
            id="tpl-eta"
            type="number"
            min={1}
            max={365}
            value={estimatedDays}
            onChange={(e) => setEstimatedDays(e.target.value)}
            placeholder="e.g. 30"
          />
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label className="text-base">Tasks</Label>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setTasks((prev) => [...prev, emptyTask()])}
          >
            <Plus aria-hidden="true" className="size-4" />
            Add task
          </Button>
        </div>
        {errors.tasks && (
          <p className="text-xs text-destructive">{errors.tasks}</p>
        )}
        <ul className="space-y-3">
          {tasks.map((t, idx) => (
            <li
              key={t.tempId}
              className="rounded-md border bg-muted/30 p-3"
            >
              <div className="flex items-start gap-2">
                <span className="mt-2 text-muted-foreground" aria-hidden="true">
                  <GripVertical className="size-4" />
                </span>
                <div className="flex-1 space-y-2">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label htmlFor={`t-${t.tempId}-title`} className="text-xs">
                        Title<span className="ml-0.5 text-destructive">*</span>
                      </Label>
                      <Input
                        id={`t-${t.tempId}-title`}
                        value={t.title}
                        onChange={(e) =>
                          setTaskField(t.tempId, "title", e.target.value)
                        }
                        aria-invalid={!!errors[`task-${idx}-title`]}
                      />
                      {errors[`task-${idx}-title`] && (
                        <p className="text-xs text-destructive">
                          {errors[`task-${idx}-title`]}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Category</Label>
                      <Select
                        value={t.category}
                        onValueChange={(v) => setTaskField(t.tempId, "category", v)}
                      >
                        <SelectTrigger>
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
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Description</Label>
                    <Textarea
                      rows={2}
                      value={t.description}
                      onChange={(e) =>
                        setTaskField(t.tempId, "description", e.target.value)
                      }
                    />
                  </div>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <div className="space-y-1">
                      <Label className="text-xs">Owner</Label>
                      <Select
                        value={t.ownerRole}
                        onValueChange={(v) =>
                          setTaskField(t.tempId, "ownerRole", v)
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {OWNERS.map((o) => (
                            <SelectItem key={o.id} value={o.id}>
                              {o.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Due (days from start)</Label>
                      <Input
                        type="number"
                        min={0}
                        max={365}
                        value={t.dueOffsetDays}
                        onChange={(e) =>
                          setTaskField(
                            t.tempId,
                            "dueOffsetDays",
                            Number(e.target.value) || 0,
                          )
                        }
                        aria-invalid={!!errors[`task-${idx}-offset`]}
                      />
                      {errors[`task-${idx}-offset`] && (
                        <p className="text-xs text-destructive">
                          {errors[`task-${idx}-offset`]}
                        </p>
                      )}
                    </div>
                    {t.category === "training" && (
                      <div className="space-y-1">
                        <Label className="text-xs">Training session</Label>
                        <Select
                          value={t.trainingId || NONE}
                          onValueChange={(v) =>
                            setTaskField(
                              t.tempId,
                              "trainingId",
                              v === NONE ? "" : v,
                            )
                          }
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Pick a training" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value={NONE}>— None —</SelectItem>
                            {trainings.map((tr) => (
                              <SelectItem key={tr.id} value={tr.id}>
                                {tr.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {errors[`task-${idx}-training`] && (
                          <p className="text-xs text-destructive">
                            {errors[`task-${idx}-training`]}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Move up"
                    onClick={() => moveTask(t.tempId, -1)}
                    disabled={idx === 0}
                  >
                    <ArrowUp className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Move down"
                    onClick={() => moveTask(t.tempId, 1)}
                    disabled={idx === tasks.length - 1}
                  >
                    <ArrowDown className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Remove"
                    onClick={() => removeTask(t.tempId)}
                    disabled={tasks.length <= 1}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex items-center justify-between gap-3 pt-2">
        <span
          role="status"
          aria-live="polite"
          className={`text-xs ${
            status === "Saved" ? "text-emerald-600" : "text-muted-foreground"
          }`}
        >
          {status}
        </span>
        <Button type="submit" disabled={busy} aria-busy={busy}>
          {busy && <Spinner size="sm" />}
          {busy
            ? "Saving…"
            : mode === "create"
              ? "Create template"
              : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
