import * as React from "react";
import { Badge } from "@/components/ui/badge";
import type { schema } from "@office/db";

type Status = schema.LeaveRequestStatus;

const labels: Record<Status, string> = {
  pending_manager: "Pending manager",
  pending_hr: "Pending HR",
  approved: "Approved",
  rejected: "Rejected",
  cancelled: "Cancelled",
};

const variants: Record<Status, "default" | "secondary" | "destructive" | "outline" | "success" | "warning" | "info"> = {
  pending_manager: "warning",
  pending_hr: "info",
  approved: "success",
  rejected: "destructive",
  cancelled: "secondary",
};

export function RequestStatusBadge({ status }: { status: string }) {
  const key = (status in labels ? status : "pending_manager") as Status;
  return (
    <Badge variant={variants[key]} className="capitalize">
      {labels[key]}
    </Badge>
  );
}

export const REQUEST_STATUS_LABELS = labels;
