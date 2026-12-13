"use client";

import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

export function FiltersSheet({
  title = "Filters",
  description,
  children,
}: {
  title?: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <div className="hidden md:block">{children}</div>
      <Sheet>
        <SheetTrigger asChild>
          <Button variant="outline" className="w-full md:hidden">
            <SlidersHorizontal />
            Filters
          </Button>
        </SheetTrigger>
        <SheetContent
          side="bottom"
          className="max-h-[90dvh] overflow-y-auto md:hidden"
        >
          <SheetHeader>
            <SheetTitle>{title}</SheetTitle>
            {description ? (
              <SheetDescription>{description}</SheetDescription>
            ) : null}
          </SheetHeader>
          <div className="mt-4 space-y-4">{children}</div>
        </SheetContent>
      </Sheet>
    </>
  );
}
