"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

type LiveRegionPoliteness = "polite" | "assertive";

type LiveRegionProps = {
  /**
   * Polite waits for the screen reader to finish speaking.
   * Assertive interrupts; reserve for things the user must hear now
   * (form errors, destructive confirmations).
   */
  politeness?: LiveRegionPoliteness;
  /** Re-read the entire region on every change (default: true). */
  atomic?: boolean;
  /** Optional id so other elements can `aria-describedby` it. */
  id?: string;
  className?: string;
  children?: React.ReactNode;
};

/**
 * Visually hidden live region. Update its text content from a ref or
 * pass children that change over time. Screen readers announce the new
 * text on the next idle moment (polite) or immediately (assertive).
 *
 * Use for: filter result counts, save-state announcements, "Saved"
 * confirmations, error recoveries.
 */
export const LiveRegion = React.forwardRef<HTMLDivElement, LiveRegionProps>(
  function LiveRegion(
    {
      politeness = "polite",
      atomic = true,
      id,
      className,
      children,
    },
    ref,
  ) {
    return (
      <div
        ref={ref}
        id={id}
        role="status"
        aria-live={politeness}
        aria-atomic={atomic}
        className={cn("sr-only", className)}
      >
        {children}
      </div>
    );
  },
);

type AlertProps = Omit<LiveRegionProps, "politeness" | "atomic" | "children"> & {
  id?: string;
  className?: string;
  children: React.ReactNode;
};

/**
 * Live region for errors. Always assertive and atomic — the user
 * must hear the problem now. Pair with `aria-describedby` on the
 * field that produced the error, and move focus to the field (or to
 * the alert itself) on appearance.
 */
export const AlertRegion = React.forwardRef<HTMLDivElement, AlertProps>(
  function AlertRegion({ id, className, children, ...rest }, ref) {
    return (
      <div
        ref={ref}
        id={id}
        role="alert"
        aria-atomic="true"
        className={cn("sr-only focus:not-sr-only", className)}
        {...rest}
      >
        {children}
      </div>
    );
  },
);
