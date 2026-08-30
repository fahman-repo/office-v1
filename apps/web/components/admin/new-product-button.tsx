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
import { ProductForm } from "@/components/admin/product-form";

export function NewProductButton() {
  const [open, setOpen] = React.useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button>
          <Plus aria-hidden="true" className="size-4" />
          New product
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>New product</SheetTitle>
          <SheetDescription>
            Add a product. SKU must be unique.
          </SheetDescription>
        </SheetHeader>
        <div className="mt-4">
          <ProductForm mode="create" onDone={() => setOpen(false)} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
