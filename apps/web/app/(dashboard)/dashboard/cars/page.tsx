import type { Metadata } from "next";
import { Plus, Car, Wrench, CheckCircle2 } from "lucide-react";
import { db, schema } from "@/lib/db";
import { asc, sql } from "drizzle-orm";
import { DataTable } from "@/components/data-table/data-table";
import { StatCard } from "@/components/dashboard/stat-card";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  carsColumns,
  type CarRow,
} from "@/components/data-table/columns/cars-columns";
import { CarForm } from "@/components/carpool/car-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Vehicle Registry",
  description:
    "Manage the office car pool. Track plate numbers, capacity, fuel, and availability.",
};

export default async function CarsPage() {
  const [rows, totals] = await Promise.all([
    db
      .select()
      .from(schema.cars)
      .orderBy(asc(schema.cars.plateNumber)),
    db
      .select({
        total: sql<number>`COUNT(*)`,
        available: sql<number>`SUM(CASE WHEN status = 'available' THEN 1 ELSE 0 END)`,
        inUse: sql<number>`SUM(CASE WHEN status = 'in_use' THEN 1 ELSE 0 END)`,
        maintenance: sql<number>`SUM(CASE WHEN status = 'maintenance' THEN 1 ELSE 0 END)`,
      })
      .from(schema.cars),
  ]);

  const data: CarRow[] = rows;
  const counts = totals[0] ?? {
    total: 0,
    available: 0,
    inUse: 0,
    maintenance: 0,
  };

  return (
    <div className="enter-up space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1
            tabIndex={-1}
            className="text-2xl font-semibold tracking-tight focus:outline-none"
          >
            Vehicle Registry
          </h1>
          <p className="text-sm text-muted-foreground">
            Office cars available for dispatch. Add or retire vehicles, and flag
            them for maintenance when needed.
          </p>
        </div>
        <Sheet>
          <SheetTrigger asChild>
            <Button>
              <Plus aria-hidden="true" className="size-4" />
              Add car
            </Button>
          </SheetTrigger>
          <SheetContent className="w-full sm:max-w-xl overflow-y-auto">
            <SheetHeader>
              <SheetTitle>Add a car</SheetTitle>
              <SheetDescription>
                Register a new office vehicle. It becomes available for dispatch once added.
              </SheetDescription>
            </SheetHeader>
            <div className="mt-4">
              <CarForm mode="create" />
            </div>
          </SheetContent>
        </Sheet>
      </div>

      <div className="stagger grid gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total vehicles"
          value={String(counts.total ?? 0)}
          description="All cars in the registry"
          icon={Car}
        />
        <StatCard
          title="Available"
          value={String(counts.available ?? 0)}
          description="Ready to dispatch"
          icon={CheckCircle2}
        />
        <StatCard
          title="In use"
          value={String(counts.inUse ?? 0)}
          description="Currently on a trip"
          icon={Car}
        />
        <StatCard
          title="Maintenance"
          value={String(counts.maintenance ?? 0)}
          description="Unavailable"
          icon={Wrench}
        />
      </div>

      <DataTable
        columns={carsColumns}
        data={data}
        searchKey="plateNumber"
        searchPlaceholder="Search by plate, name, or model…"
        caption="Office car registry with plate, capacity, fuel, and current status."
        columnLabels={{
          plateNumber: "Plate",
          name: "Name",
          capacity: "Capacity",
          fuelType: "Fuel",
          status: "Status",
          actions: "Actions",
        }}
        emptyState={{
          title: "No cars registered yet",
          description: "Add your first office car to start dispatching.",
        }}
      />
    </div>
  );
}
