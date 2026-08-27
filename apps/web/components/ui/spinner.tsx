import * as React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

type SpinnerProps = React.HTMLAttributes<HTMLSpanElement> & {
  size?: "sm" | "md";
  label?: string;
};

export function Spinner({ className, size = "sm", label, ...props }: SpinnerProps) {
  const dim = size === "sm" ? "size-4" : "size-5";
  return (
    <span
      role="status"
      aria-live="polite"
      className={cn("inline-flex items-center", className)}
      {...props}
    >
      <Loader2 aria-hidden="true" className={cn("spin shrink-0", dim)} />
      {label && <span className="sr-only">{label}</span>}
    </span>
  );
}
