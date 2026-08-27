"use client";

import * as React from "react";
import { MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type RowActionItem =
  | {
      kind: "item";
      label: string;
      onSelect: () => void;
      destructive?: boolean;
    }
  | { kind: "separator" }
  | { kind: "label"; label: string };

type RowActionsProps = {
  /** Accessible name for the trigger; should name the row. */
  label: string;
  /** Items rendered in the menu, in order. */
  items: RowActionItem[];
  /** Where the menu anchors. Defaults to "end". */
  align?: "start" | "center" | "end";
};

/**
 * Per-row "..." menu used inside data tables.
 *
 * The trigger is a 32px icon button whose hit area is expanded to 48px via a
 * pseudo-element (`after:absolute after:-inset-2`). The label is required so
 * the screen reader announces which row the menu will act on, not just "Open
 * menu". The same trigger is reused across every column definition; what
 * changes is the `items` array.
 */
export function RowActions({ label, items, align = "end" }: RowActionsProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative size-8 after:absolute after:-inset-2 after:content-['']"
          aria-label={label}
        >
          <MoreHorizontal aria-hidden="true" className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align}>
        {items.map((item, index) => {
          if (item.kind === "separator") {
            return <DropdownMenuSeparator key={`sep-${index}`} />;
          }
          if (item.kind === "label") {
            return (
              <DropdownMenuLabel key={`label-${index}`}>
                {item.label}
              </DropdownMenuLabel>
            );
          }
          return (
            <DropdownMenuItem
              key={item.label}
              onClick={item.onSelect}
              className={
                item.destructive
                  ? "text-destructive focus:text-destructive"
                  : undefined
              }
            >
              {item.label}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
