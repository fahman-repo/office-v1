"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Car, UserCog } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const NONE = "__none__";

type DispatchDialogProps = {
  requestId: string;
  mode: string;
  cars: { id: string; label: string }[];
  drivers: { id: string; label: string }[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function CarpoolDispatchDialog({
  requestId,
  mode,
  cars,
  drivers,
  open,
  onOpenChange,
}: DispatchDialogProps) {
  const router = useRouter();
  const [carId, setCarId] = React.useState<string>(cars[0]?.id ?? NONE);
  const [driverId, setDriverId] = React.useState<string>(
    drivers[0]?.id ?? NONE,
  );
  const [notes, setNotes] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const isSelfDrive = mode === "self_drive";

  async function handleConfirm() {
    if (!carId || carId === NONE) {
      toast.error("Select a car to dispatch.");
      return;
    }
    if (!isSelfDrive && (driverId === NONE || !driverId)) {
      toast.error("Select a driver for this request.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/carpool/${requestId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "dispatch",
          assignedCarId: carId,
          assignedDriverId: isSelfDrive ? null : driverId,
          notes: notes.trim() || undefined,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Request failed");
      }
      toast.success("Request dispatched", {
        description: "The car and driver have been notified.",
      });
      onOpenChange(false);
      router.refresh();
      if (typeof window !== "undefined") window.location.reload();
    } catch (err) {
      toast.error("Could not dispatch", {
        description: err instanceof Error ? err.message : "Unknown error",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Car aria-hidden="true" className="size-4" />
            Dispatch request
          </DialogTitle>
          <DialogDescription>
            Pick a car
            {!isSelfDrive && " and an office driver"} to fulfill this request.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="dispatch-car">Car</Label>
            <Select value={carId} onValueChange={setCarId}>
              <SelectTrigger id="dispatch-car">
                <SelectValue placeholder="Select a car" />
              </SelectTrigger>
              <SelectContent>
                {cars.length === 0 && (
                  <SelectItem value={NONE} disabled>
                    No available cars
                  </SelectItem>
                )}
                {cars.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {!isSelfDrive && (
            <div className="space-y-1.5">
              <Label htmlFor="dispatch-driver" className="flex items-center gap-1">
                <UserCog aria-hidden="true" className="size-3.5" />
                Driver
              </Label>
              <Select value={driverId} onValueChange={setDriverId}>
                <SelectTrigger id="dispatch-driver">
                  <SelectValue placeholder="Select a driver" />
                </SelectTrigger>
                <SelectContent>
                  {drivers.length === 0 && (
                    <SelectItem value={NONE} disabled>
                      No active drivers
                    </SelectItem>
                  )}
                  {drivers.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="dispatch-notes">Dispatch notes (optional)</Label>
            <Textarea
              id="dispatch-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="e.g. Pickup at side entrance; driver will call on arrival"
            />
          </div>
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={submitting}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleConfirm}
            disabled={submitting}
            aria-busy={submitting}
          >
            {submitting && <Spinner size="sm" />}
            {submitting ? "Dispatching…" : "Confirm dispatch"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
