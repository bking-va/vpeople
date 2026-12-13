"use client";

import Link from "next/link";
import { MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export type PageAction = {
  label: string;
  href?: string;
  onClick?: () => void;
  variant?: "default" | "outline" | "destructive" | "secondary" | "ghost";
  icon?: React.ReactNode;
  /** Keep this button visible on small screens instead of moving it into More. */
  primary?: boolean;
};

function ActionButton({ action }: { action: PageAction }) {
  const content = (
    <>
      {action.icon}
      {action.label}
    </>
  );
  if (action.href) {
    return (
      <Button asChild variant={action.variant ?? "outline"}>
        <Link href={action.href}>{content}</Link>
      </Button>
    );
  }
  return (
    <Button variant={action.variant ?? "outline"} onClick={action.onClick}>
      {content}
    </Button>
  );
}

export function PageHeader({
  title,
  description,
  toolbar,
  actions = [],
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  toolbar?: React.ReactNode;
  actions?: PageAction[];
  className?: string;
}) {
  const hasExplicitPrimary = actions.some((action) => action.primary);
  const primary = hasExplicitPrimary
    ? actions.filter((action) => action.primary)
    : actions.slice(0, 1);
  const overflow = actions.filter((action) => !primary.includes(action));

  return (
    <div
      className={cn(
        "flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between",
        className
      )}
    >
      <div className="min-w-0 space-y-1">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        {description ? (
          <p className="text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {toolbar || actions.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          {toolbar}
          {actions.length > 0 ? (
            <>
              <div className="hidden flex-wrap gap-2 md:flex">
                {actions.map((action) => (
                  <ActionButton key={action.label} action={action} />
                ))}
              </div>
              <div className="flex flex-wrap gap-2 md:hidden">
                {primary.map((action) => (
                  <ActionButton key={action.label} action={action} />
                ))}
                {overflow.length > 0 ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" aria-label="More actions">
                        <MoreHorizontal />
                        More
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="min-w-48">
                      {overflow.map((action) =>
                        action.href ? (
                          <DropdownMenuItem key={action.label} asChild>
                            <Link href={action.href}>{action.label}</Link>
                          </DropdownMenuItem>
                        ) : (
                          <DropdownMenuItem
                            key={action.label}
                            onClick={action.onClick}
                          >
                            {action.label}
                          </DropdownMenuItem>
                        )
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : null}
              </div>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
