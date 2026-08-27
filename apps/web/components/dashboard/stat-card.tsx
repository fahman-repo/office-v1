import * as React from "react";
import type { LucideIcon } from "lucide-react";
import { TrendingUp, TrendingDown } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type StatCardProps = {
  title: string;
  value: string;
  description?: string;
  change?: number;
  icon: LucideIcon;
  iconClassName?: string;
};

export function StatCard({
  title,
  value,
  description,
  change,
  icon: Icon,
  iconClassName,
}: StatCardProps) {
  const isPositive = (change ?? 0) >= 0;
  const TrendIcon = isPositive ? TrendingUp : TrendingDown;
  const titleId = React.useId();

  return (
    <Card aria-labelledby={titleId}>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
        <CardTitle
          id={titleId}
          className="text-sm font-medium text-muted-foreground"
        >
          {title}
        </CardTitle>
        <div
          aria-hidden="true"
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-md bg-muted",
            iconClassName,
          )}
        >
          <Icon className="size-4" />
        </div>
      </CardHeader>
      <CardContent>
        <div className="truncate text-2xl font-semibold tracking-tight tabular-nums">
          {value}
        </div>
        {(description || change !== undefined) && (
          <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
            {change !== undefined && (
              <span
                role="status"
                aria-label={`${isPositive ? "Up" : "Down"} ${Math.abs(change).toFixed(1)} percent`}
                className={cn(
                  "inline-flex items-center gap-0.5 font-medium",
                  isPositive
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-rose-600 dark:text-rose-400",
                )}
              >
                <TrendIcon aria-hidden="true" className="size-3" />
                {Math.abs(change).toFixed(1)}%
              </span>
            )}
            {description && <span>{description}</span>}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
