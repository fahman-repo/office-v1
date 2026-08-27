import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatCurrency, formatRelativeTime } from "@/lib/format";

type RecentOrder = {
  id: string;
  customerName: string;
  productName: string;
  total: number;
  status: string;
  createdAt: Date | number;
};

const statusVariants: Record<string, "success" | "warning" | "info" | "secondary" | "destructive"> = {
  completed: "success",
  processing: "info",
  pending: "warning",
  refunded: "secondary",
  cancelled: "destructive",
};

export function RecentOrders({ orders }: { orders: RecentOrder[] }) {
  return (
    <Card>
      <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div>
          <CardTitle as="h2">Recent Orders</CardTitle>
          <CardDescription>Latest transactions across all customers</CardDescription>
        </div>
        <Link
          href="/dashboard/orders"
          className="self-start text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:text-foreground sm:self-auto"
        >
          View all orders
          <span aria-hidden="true" className="ml-1">
            →
          </span>
        </Link>
      </CardHeader>
      <CardContent>
        {orders.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            No recent orders yet.
          </p>
        ) : (
          <ul role="list" className="stagger space-y-4">
            {orders.map((order) => (
              <li
                key={order.id}
                className="flex items-center gap-4"
                aria-label={`Order from ${order.customerName} for ${order.productName}, total ${formatCurrency(order.total)}, status ${order.status}`}
              >
                <div className="flex flex-1 flex-col gap-0.5 overflow-hidden">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium">
                      {order.customerName}
                    </span>
                    <Badge
                      variant={statusVariants[order.status] ?? "secondary"}
                      className="capitalize"
                    >
                      <span className="sr-only">Status: </span>
                      {order.status}
                    </Badge>
                  </div>
                  <span className="truncate text-xs text-muted-foreground">
                    {order.productName} · {formatRelativeTime(order.createdAt)}
                  </span>
                </div>
                <div className="text-sm font-medium tabular-nums">
                  {formatCurrency(order.total)}
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
