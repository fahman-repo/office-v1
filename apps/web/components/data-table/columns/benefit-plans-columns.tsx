"use client";

import type { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { MoreHorizontal, Trash2, Archive } from "lucide-react";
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

export type BenefitPlanRow = {
  id: string;
  name: string;
  code: string;
  category: string;
  description: string | null;
  provider: string | null;
  status: string;
  coverageAmount: number | null;
  createdAt: Date | string;
  updatedAt: Date | string;
  tierCount: number;
  activeEnrollmentCount: number;
};

const statusVariant: Record<
  string,
  "success" | "warning" | "secondary" | "destructive" | "info" | "outline"
> = {
  draft: "outline",
  active: "success",
  suspended: "warning",
  archived: "secondary",
};

const statusLabel: Record<string, string> = {
  draft: "Draft",
  active: "Active",
  suspended: "Suspended",
  archived: "Archived",
};

const categoryLabel: Record<string, string> = {
  health: "Health",
  dental: "Dental",
  vision: "Vision",
  life: "Life",
  disability: "Disability",
  wellness: "Wellness",
  other: "Other",
};

async function archivePlan(id: string, name: string) {
  try {
    const res = await fetch(`/api/benefits/plans/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status: "archived" }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error ?? "Request failed");
    }
    toast.success("Plan archived", { description: name });
    if (typeof window !== "undefined") window.location.reload();
  } catch (err) {
    toast.error("Could not archive plan", {
      description: err instanceof Error ? err.message : "Unknown error",
    });
  }
}

async function deletePlan(id: string, name: string) {
  const ok = window.confirm(
    `Permanently delete the plan "${name}"? This cannot be undone.`,
  );
  if (!ok) return;
  try {
    const res = await fetch(`/api/benefits/plans/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error ?? "Request failed");
    }
    toast.success("Plan deleted", { description: name });
    if (typeof window !== "undefined") window.location.reload();
  } catch (err) {
    toast.error("Could not delete plan", {
      description: err instanceof Error ? err.message : "Unknown error",
    });
  }
}

export function createBenefitPlanColumns({
  canUpdate,
  canDelete,
}: {
  canUpdate: boolean;
  canDelete: boolean;
}): ColumnDef<BenefitPlanRow>[] {
  return [
  {
    accessorKey: "name",
    header: "Plan",
    cell: ({ row }) => {
      const p = row.original;
      return (
        <Link
          href={`/dashboard/benefits/plans/${p.id}`}
          className="group flex flex-col"
        >
          <span className="truncate font-medium group-hover:underline">
            {p.name}
          </span>
          <span className="truncate text-xs text-muted-foreground">
            {p.code}
          </span>
        </Link>
      );
    },
  },
  {
    accessorKey: "category",
    header: "Category",
    cell: ({ row }) => (
      <span className="capitalize">
        {categoryLabel[row.original.category] ?? row.original.category}
      </span>
    ),
  },
  {
    accessorKey: "provider",
    header: "Provider",
    cell: ({ row }) => row.original.provider ?? "—",
  },
  {
    id: "tiers",
    header: "Tiers",
    cell: ({ row }) => row.original.tierCount,
  },
  {
    id: "enrollments",
    header: "Active enrollments",
    cell: ({ row }) => row.original.activeEnrollmentCount,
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
    header: "",
    cell: ({ row }) => {
      const p = row.original;
      const showArchive = canUpdate && p.status !== "archived";
      const showDelete = canDelete;
      if (!canUpdate && !canDelete) return null;
      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Plan actions">
              <MoreHorizontal aria-hidden="true" className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem asChild>
              <Link href={`/dashboard/benefits/plans/${p.id}`}>View detail</Link>
            </DropdownMenuItem>
            {showArchive ? (
              <DropdownMenuItem onSelect={() => archivePlan(p.id, p.name)}>
                <Archive aria-hidden="true" className="size-4" />
                Archive
              </DropdownMenuItem>
            ) : null}
            {showDelete ? (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={() => deletePlan(p.id, p.name)}
                  className="text-destructive focus:text-destructive"
                >
                  <Trash2 aria-hidden="true" className="size-4" />
                  Delete
                </DropdownMenuItem>
              </>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      );
    },
  },
];
}

// Backwards-compatible alias. New consumers should use `createBenefitPlanColumns`.
export const benefitPlanColumns: ColumnDef<BenefitPlanRow>[] = createBenefitPlanColumns({
  canUpdate: true,
  canDelete: true,
});
