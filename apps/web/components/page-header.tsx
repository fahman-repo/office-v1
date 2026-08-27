import * as React from "react";
import { cn } from "@/lib/utils";

type PageHeaderProps = {
  title: string;
  description?: string;
  /** Right-aligned element, e.g. a "New X" button. */
  action?: React.ReactNode;
  /** Layout direction of the action at narrow widths. */
  align?: "end" | "start";
  className?: string;
};

/**
 * Standard page header: H1 with description and an optional action.
 *
 * The H1 is `tabIndex={-1}` so client-side route changes can move
 * focus to it (the skip target inside `<main>` is also `tabIndex=-1`;
 * either path is valid). The description sits in a `<p>` so screen
 * readers announce it after the heading.
 *
 * Stacks on narrow, sits side-by-side from `sm:` upward. The action
 * keeps its natural width on narrow (`align="start"` would left-align
 * the action under the description; default `align="end"` keeps it
 * where the layout feels balanced).
 */
export function PageHeader({
  title,
  description,
  action,
  align = "end",
  className,
}: PageHeaderProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between",
        className,
      )}
    >
      <div>
        <h1
          tabIndex={-1}
          className="text-2xl font-semibold tracking-tight focus:outline-none"
        >
          {title}
        </h1>
        {description && (
          <p className="text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      {action && (
        <div
          className={cn(
            align === "start" ? "self-start" : "self-start sm:self-auto",
          )}
        >
          {action}
        </div>
      )}
    </div>
  );
}
