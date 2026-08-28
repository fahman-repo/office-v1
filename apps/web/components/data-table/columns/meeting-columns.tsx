"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { MoreHorizontal, Pencil, Ban, CheckCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MeetingStatusBadge } from "@/components/meetings/meeting-status-badge";

export type MeetingRow = {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string;
  location: string | null;
  meetingLink: string | null;
  organizerId: string;
  organizerName: string | null;
  organizerEmail: string | null;
  notes: string | null;
  status: string;
  createdAt: Date | string;
  updatedAt: Date | string;
};

async function cancelMeeting(id: string, summary: string) {
  try {
    const res = await fetch(`/api/meetings/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "cancel" }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error ?? "Request failed");
    }
    toast.success("Meeting cancelled", { description: summary });
    window.location.reload();
  } catch (err) {
    toast.error("Could not cancel meeting", {
      description: err instanceof Error ? err.message : "Unknown error",
    });
  }
}

async function completeMeeting(id: string, summary: string) {
  try {
    const res = await fetch(`/api/meetings/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "complete" }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error ?? "Request failed");
    }
    toast.success("Meeting marked as completed", { description: summary });
    window.location.reload();
  } catch (err) {
    toast.error("Could not complete meeting", {
      description: err instanceof Error ? err.message : "Unknown error",
    });
  }
}

async function deleteMeeting(id: string, summary: string) {
  const ok = window.confirm(
    `Permanently delete "${summary}"? This cannot be undone.`
  );
  if (!ok) return;
  try {
    const res = await fetch(`/api/meetings/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error ?? "Request failed");
    }
    toast.success("Meeting deleted", { description: summary });
    window.location.reload();
  } catch (err) {
    toast.error("Could not delete meeting", {
      description: err instanceof Error ? err.message : "Unknown error",
    });
  }
}

export function createMeetingColumns({
  canUpdate,
  canDelete,
  onEdit,
}: {
  canUpdate: boolean;
  canDelete: boolean;
  onEdit: (row: MeetingRow) => void;
}): ColumnDef<MeetingRow>[] {
  return [
    {
      accessorKey: "title",
      header: "Meeting",
      cell: ({ row }) => {
        const r = row.original;
        return (
          <div className="flex max-w-xs flex-col">
            <span className="truncate font-medium">{r.title}</span>
            {r.notes && (
              <span className="truncate text-xs text-muted-foreground">
                {r.notes}
              </span>
            )}
          </div>
        );
      },
    },
    {
      id: "when",
      header: "When",
      cell: ({ row }) => {
        const r = row.original;
        return (
          <div className="flex flex-col">
            <span className="font-medium">{r.date}</span>
            <span className="text-xs text-muted-foreground">
              {r.startTime} – {r.endTime}
            </span>
          </div>
        );
      },
    },
    {
      id: "where",
      header: "Location / Link",
      cell: ({ row }) => {
        const r = row.original;
        if (r.location && r.meetingLink) {
          return (
            <div className="flex max-w-xs flex-col">
              <span className="truncate font-medium">{r.location}</span>
              <a
                href={r.meetingLink}
                target="_blank"
                rel="noopener noreferrer"
                className="truncate text-xs text-blue-600 hover:underline"
              >
                {r.meetingLink}
              </a>
            </div>
          );
        }
        if (r.location) {
          return (
            <span className="truncate">{r.location}</span>
          );
        }
        if (r.meetingLink) {
          return (
            <a
              href={r.meetingLink}
              target="_blank"
              rel="noopener noreferrer"
              className="block max-w-xs truncate text-blue-600 hover:underline"
            >
              {r.meetingLink}
            </a>
          );
        }
        return <span className="text-muted-foreground">—</span>;
      },
    },
    {
      accessorKey: "organizerName",
      header: "Organizer",
      cell: ({ row }) => (
        <span className="truncate">{row.original.organizerName ?? "—"}</span>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => <MeetingStatusBadge status={row.original.status} />,
    },
    {
      id: "actions",
      cell: ({ row }) => {
        const r = row.original;
        const summary = `${r.title} · ${r.date}`;
        const isScheduled = r.status === "scheduled";
        const isTerminal = r.status === "cancelled" || r.status === "completed";
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="relative size-8 after:absolute after:-inset-2 after:content-['']"
                aria-label={`Open menu for meeting`}
              >
                <MoreHorizontal aria-hidden="true" className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {canUpdate && isScheduled && (
                <DropdownMenuItem onClick={() => onEdit(r)}>
                  <Pencil aria-hidden="true" className="size-3.5" />
                  Edit
                </DropdownMenuItem>
              )}
              {canUpdate && isScheduled && (
                <DropdownMenuItem onClick={() => completeMeeting(r.id, summary)}>
                  <CheckCheck aria-hidden="true" className="size-3.5" />
                  Mark completed
                </DropdownMenuItem>
              )}
              {canUpdate && !isTerminal && (
                <DropdownMenuItem onClick={() => cancelMeeting(r.id, summary)}>
                  <Ban aria-hidden="true" className="size-3.5" />
                  Cancel meeting
                </DropdownMenuItem>
              )}
              {canDelete && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onClick={() => deleteMeeting(r.id, summary)}
                  >
                    <Trash2 aria-hidden="true" className="size-3.5" />
                    Delete
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];
}
