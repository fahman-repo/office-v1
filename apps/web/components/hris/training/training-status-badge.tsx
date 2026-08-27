import { Badge } from "@/components/ui/badge";
import {
  CalendarClock,
  CheckCircle2,
  CircleDashed,
  CircleSlash,
  PlayCircle,
} from "lucide-react";
import type { TrainingStatus } from "@office/db/schema";
import { TRAINING_STATUS_LABELS } from "@/lib/training-labels";

type Variant = "default" | "secondary" | "destructive" | "outline" | "success" | "warning" | "info";

const STATUS_MAP: Record<
  TrainingStatus,
  { variant: Variant; Icon: React.ComponentType<{ className?: string }> }
> = {
  draft: { variant: "outline", Icon: CircleDashed },
  scheduled: { variant: "info", Icon: CalendarClock },
  in_progress: { variant: "warning", Icon: PlayCircle },
  completed: { variant: "success", Icon: CheckCircle2 },
  cancelled: { variant: "secondary", Icon: CircleSlash },
};

export function TrainingStatusBadge({ status }: { status: TrainingStatus }) {
  const entry = STATUS_MAP[status];
  const Icon = entry.Icon;
  return (
    <Badge variant={entry.variant} className="gap-1 capitalize">
      <Icon aria-hidden="true" className="size-3" />
      {TRAINING_STATUS_LABELS[status]}
    </Badge>
  );
}
