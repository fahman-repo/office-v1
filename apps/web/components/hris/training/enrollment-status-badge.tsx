import { Badge } from "@/components/ui/badge";
import {
  CheckCircle2,
  Clock,
  XCircle,
  Hourglass,
  Slash,
  AlertTriangle,
} from "lucide-react";
import type { EnrollmentStatus } from "@office/db/schema";
import { ENROLLMENT_STATUS_LABELS } from "@/lib/training-labels";

const STATUS_MAP: Record<
  EnrollmentStatus,
  { variant: "default" | "secondary" | "destructive" | "outline" | "success" | "warning" | "info"; Icon: React.ComponentType<{ className?: string }> }
> = {
  pending: { variant: "warning", Icon: Clock },
  approved: { variant: "success", Icon: CheckCircle2 },
  waitlisted: { variant: "info", Icon: Hourglass },
  rejected: { variant: "destructive", Icon: XCircle },
  cancelled: { variant: "secondary", Icon: Slash },
  completed: { variant: "success", Icon: CheckCircle2 },
  no_show: { variant: "outline", Icon: AlertTriangle },
};

export function EnrollmentStatusBadge({ status }: { status: EnrollmentStatus }) {
  const entry = STATUS_MAP[status];
  const Icon = entry.Icon;
  return (
    <Badge variant={entry.variant} className="gap-1 capitalize">
      <Icon aria-hidden="true" className="size-3" />
      {ENROLLMENT_STATUS_LABELS[status]}
    </Badge>
  );
}
