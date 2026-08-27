"use client";

import * as React from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AUDIT_ACTIONS, type AuditAction } from "@/lib/audit-types";

type Filters = {
  entity: string;
  action: "" | AuditAction;
  actor: string;
  dateFrom: string;
  dateTo: string;
};

type Props = Filters & {
  entityOptions: string[];
  onEntityChange: (v: string) => void;
  onActionChange: (v: "" | AuditAction) => void;
  onActorChange: (v: string) => void;
  onDateFromChange: (v: string) => void;
  onDateToChange: (v: string) => void;
  onReset: () => void;
};

export function AuditLogFilters({
  entity,
  action,
  actor,
  dateFrom,
  dateTo,
  entityOptions,
  onEntityChange,
  onActionChange,
  onActorChange,
  onDateFromChange,
  onDateToChange,
  onReset,
}: Props) {
  const isActive = Boolean(entity || action || actor || dateFrom || dateTo);

  return (
    <div
      role="group"
      aria-label="Filter audit log"
      className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center"
    >
      <Select
        value={entity || "_all"}
        onValueChange={(v) => onEntityChange(v === "_all" ? "" : v)}
      >
        <SelectTrigger className="h-9 w-full sm:w-44" aria-label="Filter by entity">
          <SelectValue placeholder="All entities" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="_all">All entities</SelectItem>
          {entityOptions.map((e) => (
            <SelectItem key={e} value={e} className="capitalize">
              {e}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select
        value={action || "_all"}
        onValueChange={(v) =>
          onActionChange(v === "_all" ? "" : (v as AuditAction))
        }
      >
        <SelectTrigger className="h-9 w-full sm:w-40" aria-label="Filter by action">
          <SelectValue placeholder="All actions" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="_all">All actions</SelectItem>
          {AUDIT_ACTIONS.map((a) => (
            <SelectItem key={a} value={a} className="capitalize">
              {a}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Input
        type="search"
        value={actor}
        onChange={(e) => onActorChange(e.target.value)}
        placeholder="Filter by actor…"
        aria-label="Filter by actor"
        className="h-9 w-full sm:w-56"
      />

      <Input
        type="date"
        value={dateFrom}
        onChange={(e) => onDateFromChange(e.target.value)}
        aria-label="From date"
        className="h-9 w-full sm:w-40"
      />
      <Input
        type="date"
        value={dateTo}
        onChange={(e) => onDateToChange(e.target.value)}
        aria-label="To date"
        className="h-9 w-full sm:w-40"
      />

      {isActive && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onReset}
          className="h-9"
        >
          <X aria-hidden="true" className="mr-1 size-3.5" />
          Reset
        </Button>
      )}
    </div>
  );
}
