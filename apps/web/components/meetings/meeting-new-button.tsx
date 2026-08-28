"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { MeetingForm } from "@/components/meetings/meeting-form";
import type { EmployeeRef } from "@/components/meetings/meeting-form";

export function MeetingNewButton({
  organizerOptions,
}: {
  organizerOptions: EmployeeRef[];
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button>
          <Plus aria-hidden="true" className="size-4" />
          New meeting
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>Schedule a meeting</SheetTitle>
          <SheetDescription>
            Set a date, time, and location or video link. The meeting is scheduled immediately.
          </SheetDescription>
        </SheetHeader>
        <div className="mt-4">
          <MeetingForm
            organizerOptions={organizerOptions}
            onDone={() => setOpen(false)}
          />
        </div>
      </SheetContent>
    </Sheet>
  );
}
