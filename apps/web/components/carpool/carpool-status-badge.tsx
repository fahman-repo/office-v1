import { Badge } from "@/components/ui/badge";

const statusVariant: Record<
  string,
  "success" | "warning" | "secondary" | "destructive" | "info" | "outline"
> = {
  draft: "outline",
  pending_manager: "warning",
  pending_ops: "info",
  approved: "success",
  rejected: "destructive",
  cancelled: "secondary",
  dispatched: "info",
  completed: "success",
};

const statusLabel: Record<string, string> = {
  draft: "Draft",
  pending_manager: "Pending manager",
  pending_ops: "Pending Ops",
  approved: "Approved",
  rejected: "Rejected",
  cancelled: "Cancelled",
  dispatched: "Dispatched",
  completed: "Completed",
};

export function CarpoolStatusBadge({ status }: { status: string }) {
  return (
    <Badge
      variant={statusVariant[status] ?? "secondary"}
      className="capitalize"
    >
      {statusLabel[status] ?? status}
    </Badge>
  );
}
