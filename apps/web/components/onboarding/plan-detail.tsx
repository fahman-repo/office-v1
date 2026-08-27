"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { Progress } from "@/components/ui/progress";
import { PlanStatusBadge } from "@/components/onboarding/plan-status-badge";
import { formatDate } from "@/lib/format";

type PlanTask = {
  id: string;
  title: string;
  description: string | null;
  category: string;
  ownerRole: string;
  dueDate: Date | string | null;
  status: string;
  completedAt: Date | string | null;
  completedBy: string | null;
  note: string | null;
  orderIndex: number;
  trainingEnrollmentId: string | null;
  trainingTitle: string | null;
  trainingStartAt: Date | string | null;
};

type Plan = {
  id: string;
  employeeId: string;
  employeeFirstName: string | null;
  employeeLastName: string | null;
  employeeEmail: string | null;
  employeeNumber: string | null;
  employeeTitle: string | null;
  templateId: string | null;
  templateName: string | null;
  status: string;
  startDate: Date | string;
  targetCompletionDate: Date | string | null;
  completedAt: Date | string | null;
  notes: string | null;
  tasks: PlanTask[];
  summary: { total: number; completed: number; skipped: number };
};

const ownerLabels: Record<string, string> = {
  hr: "HR",
  manager: "Manager",
  employee: "Employee",
};

export function PlanDetail({ plan }: { plan: Plan }) {
  const router = useRouter();
  const [busy, setBusy] = React.useState<string | null>(null);
  const [confirmComplete, setConfirmComplete] = React.useState(false);
  const [confirmCancel, setConfirmCancel] = React.useState(false);

  const summary = plan.summary ?? { total: 0, completed: 0, skipped: 0 };
  const denominator = Math.max(1, summary.total - summary.skipped);
  const percent = Math.round((summary.completed / denominator) * 100);
  const isClosed = plan.status === "completed" || plan.status === "cancelled";
  const trainingTasks = plan.tasks.filter((t) => t.category === "training");

  async function updateTask(
    taskId: string,
    body: { status?: string; note?: string | null },
  ) {
    setBusy(taskId);
    try {
      const res = await fetch(`/api/onboarding/plans/${plan.id}/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error ?? "Update failed");
      }
      toast.success("Task updated");
      router.refresh();
    } catch (err) {
      toast.error("Could not update task", {
        description: err instanceof Error ? err.message : "Unknown error",
      });
    } finally {
      setBusy(null);
    }
  }

  async function runAction(path: "complete" | "cancel") {
    setBusy(path);
    try {
      const res = await fetch(`/api/onboarding/plans/${plan.id}/${path}`, {
        method: "POST",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error ?? "Action failed");
      }
      toast.success(path === "complete" ? "Onboarding completed" : "Plan cancelled");
      setConfirmComplete(false);
      setConfirmCancel(false);
      router.refresh();
    } catch (err) {
      toast.error("Action failed", {
        description: err instanceof Error ? err.message : "Unknown error",
      });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between gap-3">
            <span>Progress</span>
            <PlanStatusBadge status={plan.status} />
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span>
              {summary.completed} of {summary.total - summary.skipped} required tasks done
              {summary.skipped > 0 ? ` (${summary.skipped} skipped)` : ""}
            </span>
            <span className="tabular-nums text-muted-foreground">{percent}%</span>
          </div>
          <Progress value={percent} label="Onboarding progress" />
          <div className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
            <span>Started {formatDate(plan.startDate)}</span>
            {plan.targetCompletionDate && (
              <span>Target {formatDate(plan.targetCompletionDate)}</span>
            )}
            {plan.completedAt && <span>Completed {formatDate(plan.completedAt)}</span>}
          </div>
          {!isClosed && (
            <div className="flex flex-wrap gap-2 pt-2">
              <Button
                onClick={() => setConfirmComplete(true)}
                disabled={busy !== null || summary.total === 0}
              >
                {busy === "complete" && <Spinner size="sm" />}
                Complete onboarding
              </Button>
              <Button
                variant="outline"
                onClick={() => setConfirmCancel(true)}
                disabled={busy !== null}
              >
                {busy === "cancel" && <Spinner size="sm" />}
                Cancel plan
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {confirmComplete && (
        <ConfirmPanel
          title="Complete onboarding?"
          description="This will mark the plan completed and activate the employee."
          busy={busy === "complete"}
          onConfirm={() => runAction("complete")}
          onCancel={() => setConfirmComplete(false)}
        />
      )}
      {confirmCancel && (
        <ConfirmPanel
          title="Cancel this plan?"
          description="The plan will be marked cancelled, the employee returned to active, and any auto-enrolled trainings cancelled."
          busy={busy === "cancel"}
          destructive
          onConfirm={() => runAction("cancel")}
          onCancel={() => setConfirmCancel(false)}
        />
      )}

      <Tabs defaultValue="tasks" className="w-full">
        <TabsList>
          <TabsTrigger value="tasks">Tasks</TabsTrigger>
          <TabsTrigger value="training">Training</TabsTrigger>
          <TabsTrigger value="notes">Notes</TabsTrigger>
        </TabsList>

        <TabsContent value="tasks" className="space-y-2">
          {plan.tasks.length === 0 ? (
            <p className="text-sm text-muted-foreground">No tasks on this plan.</p>
          ) : (
            <ul className="space-y-2">
              {plan.tasks.map((t) => (
                <TaskRow
                  key={t.id}
                  task={t}
                  busy={busy === t.id}
                  disabled={isClosed}
                  onUpdate={(body) => updateTask(t.id, body)}
                />
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="training" className="space-y-2">
          {trainingTasks.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No training sessions were auto-enrolled from this plan.
            </p>
          ) : (
            <ul className="space-y-2">
              {trainingTasks.map((t) => (
                <li
                  key={t.id}
                  className="flex items-center justify-between gap-2 rounded-md border p-3 text-sm"
                >
                  <div>
                    <p className="font-medium">
                      {t.trainingTitle ?? "Training session"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {t.trainingStartAt ? formatDate(t.trainingStartAt) : "—"}
                    </p>
                  </div>
                  <Badge variant="outline" className="capitalize">
                    {t.status.replace("_", " ")}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="notes">
          {plan.notes ? (
            <p className="whitespace-pre-wrap text-sm">{plan.notes}</p>
          ) : (
            <p className="text-sm text-muted-foreground">No plan notes.</p>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function TaskRow({
  task,
  busy,
  disabled,
  onUpdate,
}: {
  task: PlanTask;
  busy: boolean;
  disabled: boolean;
  onUpdate: (body: { status?: string; note?: string | null }) => void;
}) {
  const done = task.status === "completed";
  const skipped = task.status === "skipped";
  return (
    <li className="flex items-start justify-between gap-3 rounded-md border p-3">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={
              done || skipped
                ? "text-sm font-medium line-through text-muted-foreground"
                : "text-sm font-medium"
            }
          >
            {task.title}
          </span>
          <Badge variant="outline" className="capitalize">
            {task.category.replace("_", " ")}
          </Badge>
          <Badge variant="secondary" className="capitalize">
            {ownerLabels[task.ownerRole] ?? task.ownerRole}
          </Badge>
        </div>
        {task.description && (
          <p className="mt-1 text-xs text-muted-foreground">{task.description}</p>
        )}
        <div className="mt-1 text-xs text-muted-foreground">
          {task.dueDate ? <>Due {formatDate(task.dueDate)}</> : "No due date"}
          {task.completedAt && <> · done {formatDate(task.completedAt)}</>}
        </div>
      </div>
      <div className="flex shrink-0 gap-2">
        {!done && !skipped && (
          <Button
            size="sm"
            onClick={() => onUpdate({ status: "completed" })}
            disabled={busy || disabled}
          >
            {busy && <Spinner size="sm" />}
            Mark complete
          </Button>
        )}
        {!skipped && !done && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => onUpdate({ status: "skipped" })}
            disabled={busy || disabled}
          >
            Skip
          </Button>
        )}
        {(done || skipped) && !disabled && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onUpdate({ status: "pending" })}
            disabled={busy}
          >
            Reopen
          </Button>
        )}
      </div>
    </li>
  );
}

function ConfirmPanel({
  title,
  description,
  busy,
  destructive,
  onConfirm,
  onCancel,
}: {
  title: string;
  description: string;
  busy: boolean;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Card className={destructive ? "border-destructive" : ""}>
      <CardContent className="space-y-3 p-4">
        <div>
          <p className="text-sm font-medium">{title}</p>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onCancel} disabled={busy}>
            Keep plan
          </Button>
          <Button
            size="sm"
            variant={destructive ? "destructive" : "default"}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy && <Spinner size="sm" />}
            Confirm
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
