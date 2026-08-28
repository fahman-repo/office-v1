import { Badge } from "@/components/ui/badge";

const statusVariant: Record<
  string,
  "success" | "secondary" | "destructive" | "info" | "outline"
> = {
  scheduled: "info",
  cancelled: "destructive",
  completed: "success",
};

const statusLabel: Record<string, string> = {
  scheduled: "Scheduled",
  cancelled: "Cancelled",
  completed: "Completed",
};

export function MeetingStatusBadge({ status }: { status: string }) {
  return (
    <Badge
      variant={statusVariant[status] ?? "secondary"}
      className="capitalize"
    >
      {statusLabel[status] ?? status}
    </Badge>
  );
}
