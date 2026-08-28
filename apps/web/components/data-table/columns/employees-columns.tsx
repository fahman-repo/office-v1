"use client";

import type { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { MoreHorizontal, ArrowUpRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatDate } from "@/lib/format";

export type EmployeeRow = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  avatarUrl: string | null;
  employeeNumber: string;
  title: string;
  status: "active" | "on_leave" | "suspended" | "terminated" | string;
  employmentType: "full_time" | "part_time" | "contract" | "intern" | string;
  hireDate: Date | string;
  departmentId: string;
  departmentName: string | null;
  roleId: string;
  roleName: string | null;
  roleLevel: number | null;
  managerId: string | null;
  managerName: string | null;
};

const statusVariant: Record<
  string,
  "success" | "warning" | "secondary" | "destructive" | "info"
> = {
  active: "success",
  on_leave: "warning",
  suspended: "secondary",
  terminated: "destructive",
};

function initials(first: string, last: string) {
  return `${first[0] ?? ""}${last[0] ?? ""}`.toUpperCase();
}

async function terminateEmployee(id: string, fullName: string) {
  try {
    const res = await fetch(`/api/employees/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error ?? "Request failed");
    }
    toast.success(`${fullName} terminated`, {
      description: "The employee record has been marked as terminated.",
    });
    if (typeof window !== "undefined") window.location.reload();
  } catch (err) {
    toast.error("Could not terminate employee", {
      description: err instanceof Error ? err.message : "Unknown error",
    });
  }
}

async function reactivateEmployee(id: string, fullName: string) {
  try {
    const res = await fetch(`/api/employees/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status: "active", terminationDate: null }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error ?? "Request failed");
    }
    toast.success(`${fullName} reactivated`, {
      description: "The employee is now active again.",
    });
    if (typeof window !== "undefined") window.location.reload();
  } catch (err) {
    toast.error("Could not reactivate employee", {
      description: err instanceof Error ? err.message : "Unknown error",
    });
  }
}

export function createEmployeeColumns({
  canUpdate,
  canDelete,
}: {
  canUpdate: boolean;
  canDelete: boolean;
}): ColumnDef<EmployeeRow>[] {
  return [
  {
    accessorKey: "firstName",
    header: "Employee",
    cell: ({ row }) => {
      const e = row.original;
      const fullName = `${e.firstName} ${e.lastName}`;
      return (
        <Link
          href={`/dashboard/people/${e.id}`}
          className="group flex items-center gap-3"
        >
          <Avatar className="size-8">
            {e.avatarUrl && <AvatarImage src={e.avatarUrl} alt={fullName} />}
            <AvatarFallback className="text-xs">
              {initials(e.firstName, e.lastName)}
            </AvatarFallback>
          </Avatar>
          <div className="flex min-w-0 flex-col">
            <span className="truncate font-medium group-hover:underline">
              {fullName}
            </span>
            <span className="truncate text-xs text-muted-foreground">
              {e.email}
            </span>
          </div>
        </Link>
      );
    },
  },
  {
    accessorKey: "title",
    header: "Title",
    cell: ({ row }) => (
      <div className="flex flex-col">
        <span className="font-medium">{row.original.title}</span>
        <span className="text-xs text-muted-foreground">
          {row.original.employeeNumber}
        </span>
      </div>
    ),
  },
  {
    accessorKey: "departmentName",
    header: "Department",
    cell: ({ row }) =>
      row.original.departmentName ? (
        row.original.departmentName
      ) : (
        <span className="text-muted-foreground">—</span>
      ),
  },
  {
    accessorKey: "roleName",
    header: "Role",
    cell: ({ row }) =>
      row.original.roleName ? (
        <Badge variant="secondary">L{row.original.roleLevel ?? "?"} · {row.original.roleName}</Badge>
      ) : (
        <span className="text-muted-foreground">—</span>
      ),
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => (
      <Badge
        variant={statusVariant[row.original.status] ?? "secondary"}
        className="capitalize"
      >
        {row.original.status.replace("_", " ")}
      </Badge>
    ),
  },
  {
    accessorKey: "hireDate",
    header: "Hired",
    cell: ({ row }) => formatDate(row.original.hireDate),
  },
  {
    accessorKey: "managerName",
    header: "Manager",
    cell: ({ row }) =>
      row.original.managerName ? (
        row.original.managerName
      ) : (
        <span className="text-muted-foreground">—</span>
      ),
  },
  {
    id: "actions",
    cell: ({ row }) => {
      const e = row.original;
      const fullName = `${e.firstName} ${e.lastName}`;
      const showEdit = canUpdate;
      const showTerminate = canDelete && e.status !== "terminated";
      const showReactivate = canUpdate && e.status === "terminated";
      if (!canUpdate && !canDelete) return null;
      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="relative size-8 after:absolute after:-inset-2 after:content-['']"
              aria-label={`Open menu for ${fullName}`}
            >
              <MoreHorizontal aria-hidden="true" className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem asChild>
              <Link href={`/dashboard/people/${e.id}`}>
                <ArrowUpRight aria-hidden="true" className="size-3.5" />
                View profile
              </Link>
            </DropdownMenuItem>
            {showEdit && (
              <DropdownMenuItem
                onClick={() =>
                  toast.info("Coming soon", {
                    description: `Inline edit for ${fullName} is on the roadmap.`,
                  })
                }
              >
                Edit
              </DropdownMenuItem>
            )}
            {showReactivate && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => reactivateEmployee(e.id, fullName)}>
                  Reactivate
                </DropdownMenuItem>
              </>
            )}
            {showTerminate && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onClick={() => terminateEmployee(e.id, fullName)}
                >
                  Terminate
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      );
    },
  },
];
}

// Backwards-compatible alias. New consumers should use `createEmployeeColumns`.
export const employeeColumns: ColumnDef<EmployeeRow>[] = createEmployeeColumns({
  canUpdate: true,
  canDelete: true,
});
