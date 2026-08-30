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
import { CustomerForm } from "@/components/admin/customer-form";

export function NewCustomerButton() {
  const [open, setOpen] = React.useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button>
          <Plus aria-hidden="true" className="size-4" />
          New customer
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>New customer</SheetTitle>
          <SheetDescription>
            Add a customer. Email must be unique.
          </SheetDescription>
        </SheetHeader>
        <div className="mt-4">
          <CustomerForm mode="create" onDone={() => setOpen(false)} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
