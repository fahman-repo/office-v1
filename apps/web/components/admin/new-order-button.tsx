"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { OrderForm } from "@/components/admin/order-form";

export function NewOrderButton({
  customers,
  products,
}: {
  customers: { id: string; name: string }[];
  products: { id: string; name: string; price: number }[];
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button>
          <Plus aria-hidden="true" className="size-4" />
          New order
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>New order</SheetTitle>
          <SheetDescription>
            Create an order for a customer. Status starts as pending.
          </SheetDescription>
        </SheetHeader>
        <div className="mt-4">
          <OrderForm
            customers={customers}
            products={products}
            onDone={() => setOpen(false)}
          />
        </div>
      </SheetContent>
    </Sheet>
  );
}
