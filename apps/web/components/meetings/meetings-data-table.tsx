"use client";

import * as React from "react";
import { DataTable } from "@/components/data-table/data-table";
import {
  createMeetingColumns,
  type MeetingRow,
} from "@/components/data-table/columns/meeting-columns";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { MeetingForm } from "@/components/meetings/meeting-form";
import type { EmployeeRef } from "@/components/meetings/meeting-form";

export function MeetingsDataTable({
  rows,
  canUpdate,
  canDelete,
  organizerOptions,
}: {
  rows: MeetingRow[];
  canUpdate: boolean;
  canDelete: boolean;
  organizerOptions: EmployeeRef[];
}) {
  const [editing, setEditing] = React.useState<MeetingRow | null>(null);
  const [open, setOpen] = React.useState(false);

  const handleEdit = React.useCallback((row: MeetingRow) => {
    setEditing(row);
    setOpen(true);
  }, []);

  const columns = React.useMemo(
    () => createMeetingColumns({ canUpdate, canDelete, onEdit: handleEdit }),
    [canUpdate, canDelete, handleEdit]
  );

  return (
    <>
      <DataTable
        columns={columns}
        data={rows}
        searchKey="title"
        searchPlaceholder="Search by title, location, or notes…"
        caption="Scheduled meetings with organizer, status, and location."
        columnLabels={{
          title: "Meeting",
          when: "When",
          where: "Location / Link",
          organizerName: "Organizer",
          status: "Status",
          actions: "Actions",
        }}
        emptyState={{
          title: "No meetings scheduled yet",
          description: "Schedule the first meeting to see it appear here.",
        }}
      />

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>Edit meeting</SheetTitle>
            <SheetDescription>
              Update the meeting details below.
            </SheetDescription>
          </SheetHeader>
          <div className="mt-4">
            {editing && (
              <MeetingForm
                initial={{
                  id: editing.id,
                  title: editing.title,
                  date: editing.date,
                  startTime: editing.startTime,
                  endTime: editing.endTime,
                  location: editing.location,
                  meetingLink: editing.meetingLink,
                  organizerId: editing.organizerId,
                  notes: editing.notes,
                }}
                organizerOptions={organizerOptions}
                onDone={() => setOpen(false)}
              />
            )}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
