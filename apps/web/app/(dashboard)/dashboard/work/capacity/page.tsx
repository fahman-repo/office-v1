import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { UserCheck } from "lucide-react";
import { CapacityMatrix } from "@/components/work/capacity-matrix";
import { getCurrentUser } from "@/lib/session";
import { resolveCrudPermissions } from "@/lib/permissions/page-guards";
import { getCapacity } from "@/lib/work/work-queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Resource Capacity",
  description:
    "See who is over- or under-utilized this week. Identify overloaded employees and rebalance workload.",
};

export default async function CapacityPage() {
  const actor = await getCurrentUser();
  if (!actor) throw new Error("Unauthenticated");
  const perms = await resolveCrudPermissions(actor, "capacity");
  if (!perms.canView) {
    notFound();
  }
  const data = await getCapacity();

  return (
    <div className="enter-up space-y-4">
      <div>
        <h1
          tabIndex={-1}
          className="text-2xl font-semibold tracking-tight focus:outline-none"
        >
          Resource Capacity
        </h1>
        <p className="text-sm text-muted-foreground">
          See who is over- or under-utilized this week. Identify overloaded employees and rebalance workload.
        </p>
      </div>

      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <UserCheck aria-hidden="true" className="size-4" />
        Based on a 40-hour weekly capacity per active employee.
      </div>

      <CapacityMatrix rows={data.rows} summary={data.summary} />
    </div>
  );
}
