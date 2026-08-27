"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDateTime } from "@/lib/format";
import type { AuditAction } from "@/lib/audit-types";

type Entry = {
  id: string;
  entity: string;
  entityId: string;
  action: AuditAction;
  oldValues: Record<string, unknown> | null;
  newValues: Record<string, unknown> | null;
  actorName: string;
  actorEmail: string | null;
  createdAt: Date | string;
};

const actionVariant: Record<
  AuditAction,
  "success" | "warning" | "destructive"
> = {
  create: "success",
  update: "warning",
  delete: "destructive",
};

function formatValue(v: unknown): string {
  if (v === null || v === undefined) return "—";
  if (v instanceof Date) return v.toISOString();
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

function DiffTable({
  oldValues,
  newValues,
}: {
  oldValues: Record<string, unknown> | null;
  newValues: Record<string, unknown> | null;
}) {
  const keys = Array.from(
    new Set([...Object.keys(oldValues ?? {}), ...Object.keys(newValues ?? {})]),
  ).sort();
  if (keys.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No field-level data captured for this entry.
      </p>
    );
  }
  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-1/3">Field</TableHead>
            <TableHead className="w-1/3">Before</TableHead>
            <TableHead className="w-1/3">After</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {keys.map((k) => {
            const a = oldValues?.[k];
            const b = newValues?.[k];
            const same = JSON.stringify(a) === JSON.stringify(b);
            return (
              <TableRow key={k}>
                <TableCell className="align-top font-mono text-xs">
                  {k}
                </TableCell>
                <TableCell
                  className={
                    same
                      ? "align-top text-muted-foreground"
                      : "align-top text-destructive line-through bg-destructive/5"
                  }
                >
                  <span className="break-words">{formatValue(a)}</span>
                </TableCell>
                <TableCell
                  className={
                    same
                      ? "align-top text-muted-foreground"
                      : "align-top text-emerald-700 bg-emerald-500/5 dark:text-emerald-400"
                  }
                >
                  <span className="break-words">{formatValue(b)}</span>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

export function AuditLogDetailDialog({
  id,
  open,
  onOpenChange,
}: {
  id: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [entry, setEntry] = React.useState<Entry | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open || !id) {
      setEntry(null);
      setError(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch(`/api/audit-logs/${id}`)
      .then(async (res) => {
        if (!res.ok) throw new Error(`Failed to load (${res.status})`);
        return (await res.json()) as Entry;
      })
      .then((data) => {
        if (!cancelled) setEntry(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Audit log entry</DialogTitle>
          <DialogDescription>
            {entry
              ? `Recorded on ${formatDateTime(entry.createdAt)}`
              : "Loading…"}
          </DialogDescription>
        </DialogHeader>

        {loading && (
          <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
            <Spinner size="sm" label="Loading entry" />
            Loading entry…
          </div>
        )}

        {error && (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        )}

        {entry && !loading && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-xs uppercase tracking-wide text-muted-foreground">
                  Actor
                </p>
                <p className="font-medium">{entry.actorName}</p>
                {entry.actorEmail && (
                  <p className="text-xs text-muted-foreground">
                    {entry.actorEmail}
                  </p>
                )}
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-muted-foreground">
                  Action
                </p>
                <Badge
                  variant={actionVariant[entry.action] ?? "secondary"}
                  className="capitalize"
                >
                  {entry.action}
                </Badge>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-muted-foreground">
                  Entity
                </p>
                <p className="font-medium capitalize">{entry.entity}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-muted-foreground">
                  Record
                </p>
                <p className="font-mono text-xs text-muted-foreground">
                  {entry.entityId}
                </p>
              </div>
            </div>

            <DiffTable
              oldValues={entry.oldValues}
              newValues={entry.newValues}
            />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
