"use client";

import type { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { MoreHorizontal, ArrowUpRight, Edit, PowerOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type CarStatus =
  | "available"
  | "in_use"
  | "maintenance"
  | "retired"
  | string;

export type CarRow = {
  id: string;
  plateNumber: string;
  name: string;
  make: string | null;
  model: string | null;
  year: number | null;
  capacity: number;
  fuelType: string;
  status: CarStatus;
  notes: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
};

const statusVariant: Record<
  string,
  "success" | "warning" | "secondary" | "destructive" | "info" | "outline"
> = {
  available: "success",
  in_use: "info",
  maintenance: "warning",
  retired: "secondary",
};

const statusLabel: Record<string, string> = {
  available: "Available",
  in_use: "In use",
  maintenance: "Maintenance",
  retired: "Retired",
};

const fuelLabel: Record<string, string> = {
  gasoline: "Gasoline",
  diesel: "Diesel",
  electric: "Electric",
  hybrid: "Hybrid",
};

async function setCarStatus(id: string, status: string, plate: string) {
  try {
    const res = await fetch(`/api/cars/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error ?? "Request failed");
    }
    toast.success(`Car ${plate} → ${statusLabel[status] ?? status}`);
    if (typeof window !== "undefined") window.location.reload();
  } catch (err) {
    toast.error("Could not update car", {
      description: err instanceof Error ? err.message : "Unknown error",
    });
  }
}

export function createCarsColumns({
  canUpdate,
  canDelete,
}: {
  canUpdate: boolean;
  canDelete: boolean;
}): ColumnDef<CarRow>[] {
  return [
  {
    accessorKey: "plateNumber",
    header: "Plate",
    cell: ({ row }) => (
      <span className="font-mono text-sm font-medium">
        {row.original.plateNumber}
      </span>
    ),
  },
  {
    accessorKey: "name",
    header: "Name",
    cell: ({ row }) => {
      const c = row.original;
      return (
        <div className="flex flex-col">
          <span className="font-medium">{c.name}</span>
          {(c.make || c.model) && (
            <span className="text-xs text-muted-foreground">
              {[c.make, c.model, c.year].filter(Boolean).join(" ")}
            </span>
          )}
        </div>
      );
    },
  },
  {
    accessorKey: "capacity",
    header: "Capacity",
    cell: ({ row }) => (
      <span className="tabular-nums">{row.original.capacity} seats</span>
    ),
  },
  {
    accessorKey: "fuelType",
    header: "Fuel",
    cell: ({ row }) => fuelLabel[row.original.fuelType] ?? row.original.fuelType,
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => (
      <Badge
        variant={statusVariant[row.original.status] ?? "secondary"}
        className="capitalize"
      >
        {statusLabel[row.original.status] ?? row.original.status}
      </Badge>
    ),
  },
  {
    id: "actions",
    cell: ({ row }) => {
      const c = row.original;
      if (!canUpdate && !canDelete) return null;
      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="relative size-8 after:absolute after:-inset-2 after:content-['']"
              aria-label={`Open menu for car ${c.plateNumber}`}
            >
              <MoreHorizontal aria-hidden="true" className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {canUpdate && (
              <>
                <DropdownMenuItem onClick={() => setCarStatus(c.id, "available", c.plateNumber)}>
                  <Edit aria-hidden="true" className="size-3.5" />
                  Mark available
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setCarStatus(c.id, "maintenance", c.plateNumber)}>
                  <Edit aria-hidden="true" className="size-3.5" />
                  Mark maintenance
                </DropdownMenuItem>
              </>
            )}
            {canDelete && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onClick={() => setCarStatus(c.id, "retired", c.plateNumber)}
                >
                  <PowerOff aria-hidden="true" className="size-3.5" />
                  Retire car
                </DropdownMenuItem>
              </>
            )}
            <DropdownMenuItem asChild>
              <Link href={`/dashboard/cars`}>
                <ArrowUpRight aria-hidden="true" className="size-3.5" />
                View registry
              </Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      );
    },
  },
];
}

// Backwards-compatible alias. New consumers should use `createCarsColumns`.
export const carsColumns: ColumnDef<CarRow>[] = createCarsColumns({
  canUpdate: true,
  canDelete: true,
});
