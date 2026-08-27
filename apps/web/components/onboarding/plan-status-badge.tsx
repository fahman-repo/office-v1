import { Badge } from "@/components/ui/badge";

const labels: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  not_started: { label: "Not started", variant: "outline" },
  in_progress: { label: "In progress", variant: "default" },
  completed: { label: "Completed", variant: "secondary" },
  cancelled: { label: "Cancelled", variant: "destructive" },
};

export function PlanStatusBadge({ status }: { status: string }) {
  const v = labels[status] ?? { label: status, variant: "outline" as const };
  return <Badge variant={v.variant}>{v.label}</Badge>;
}
