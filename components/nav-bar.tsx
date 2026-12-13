"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Briefcase,
  Calendar,
  ChevronDown,
  LayoutGrid,
  Menu,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { CommandPalette, SearchTrigger } from "@/components/command-palette";

type NavBarProps = {
  email: string | null | undefined;
  showAdmin: boolean;
  signOutAction: () => Promise<void>;
};

const PEOPLE_LINKS = [
  { href: "/people", label: "Employee list" },
  { href: "/people/directory", label: "Directory" },
  { href: "/org-chart", label: "Org chart" },
  { href: "/seats", label: "Seats" },
];

const TIME_LINKS = [
  { href: "/time-off", label: "Time off" },
  { href: "/time-off/calendar", label: "Team calendar" },
  { href: "/time-tracking", label: "Time tracking" },
];

const WORK_LINKS = [
  { href: "/hiring", label: "Hiring" },
  { href: "/tasks", label: "Tasks" },
  { href: "/onboarding", label: "Onboarding" },
  { href: "/offboarding", label: "Offboarding" },
  { href: "/files", label: "Files" },
  { href: "/training", label: "Training" },
  { href: "/assets", label: "Assets" },
];

const ADMIN_INSIGHT_LINKS = [
  { href: "/reports", label: "Reports" },
  { href: "/enps", label: "eNPS" },
];

const ADMIN_SETUP_LINKS = [
  { href: "/settings", label: "Settings" },
  { href: "/admin", label: "Org lists" },
  { href: "/approvals", label: "Approvals" },
];

function MenuTrigger({
  icon: Icon,
  label,
}: {
  icon: typeof Users;
  label: string;
}) {
  return (
    <DropdownMenuTrigger asChild>
      <button
        type="button"
        className="flex min-h-11 items-center gap-1.5 text-sm font-medium text-gray-700 hover:text-primary"
      >
        <Icon className="h-4 w-4" />
        {label}
        <ChevronDown className="h-3 w-3 opacity-60" />
      </button>
    </DropdownMenuTrigger>
  );
}

function SheetNavLink({
  href,
  children,
  onNavigate,
}: {
  href: string;
  children: React.ReactNode;
  onNavigate: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      className="flex min-h-11 items-center rounded-md px-3 text-sm font-medium hover:bg-accent"
    >
      {children}
    </Link>
  );
}

export function NavBar({ email, showAdmin, signOutAction }: NavBarProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((current) => !current);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <nav className="sticky top-0 z-40 border-b bg-white pt-[env(safe-area-inset-top)]">
        <div className="container mx-auto flex h-14 items-center justify-between gap-2 px-4">
          <div className="flex min-w-0 items-center gap-2">
            <Sheet open={navOpen} onOpenChange={setNavOpen}>
              <SheetTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="md:hidden"
                  aria-label="Open menu"
                >
                  <Menu />
                </Button>
              </SheetTrigger>
              <SheetContent
                side="left"
                className="flex w-[min(20rem,100%)] flex-col gap-0 overflow-y-auto p-0 pb-[env(safe-area-inset-bottom)]"
              >
                <SheetHeader className="border-b p-4 text-left">
                  <SheetTitle>vPeople</SheetTitle>
                </SheetHeader>
                <div className="flex-1 space-y-4 p-3">
                  <div>
                    <p className="px-3 pb-1 text-xs font-semibold uppercase text-muted-foreground">
                      People
                    </p>
                    {PEOPLE_LINKS.map((link) => (
                      <SheetNavLink
                        key={link.href}
                        href={link.href}
                        onNavigate={() => setNavOpen(false)}
                      >
                        {link.label}
                      </SheetNavLink>
                    ))}
                    {showAdmin ? (
                      <SheetNavLink
                        href="/people/new"
                        onNavigate={() => setNavOpen(false)}
                      >
                        New employee
                      </SheetNavLink>
                    ) : null}
                  </div>
                  <div>
                    <p className="px-3 pb-1 text-xs font-semibold uppercase text-muted-foreground">
                      Time
                    </p>
                    {TIME_LINKS.map((link) => (
                      <SheetNavLink
                        key={link.href}
                        href={link.href}
                        onNavigate={() => setNavOpen(false)}
                      >
                        {link.label}
                      </SheetNavLink>
                    ))}
                  </div>
                  <div>
                    <p className="px-3 pb-1 text-xs font-semibold uppercase text-muted-foreground">
                      Work
                    </p>
                    {WORK_LINKS.map((link) => (
                      <SheetNavLink
                        key={link.href}
                        href={link.href}
                        onNavigate={() => setNavOpen(false)}
                      >
                        {link.label}
                      </SheetNavLink>
                    ))}
                  </div>
                  {showAdmin ? (
                    <div>
                      <p className="px-3 pb-1 text-xs font-semibold uppercase text-muted-foreground">
                        Admin
                      </p>
                      {[...ADMIN_INSIGHT_LINKS, ...ADMIN_SETUP_LINKS].map(
                        (link) => (
                          <SheetNavLink
                            key={link.href}
                            href={link.href}
                            onNavigate={() => setNavOpen(false)}
                          >
                            {link.label}
                          </SheetNavLink>
                        )
                      )}
                    </div>
                  ) : null}
                </div>
                <div className="border-t p-4">
                  {email ? (
                    <p className="mb-3 truncate text-sm text-muted-foreground">
                      {email}
                    </p>
                  ) : null}
                  <form action={signOutAction}>
                    <Button type="submit" variant="outline" className="w-full">
                      Sign Out
                    </Button>
                  </form>
                </div>
              </SheetContent>
            </Sheet>
            <Link
              href="/"
              className="shrink-0 text-xl font-bold text-primary"
            >
              vPeople
            </Link>
            <div className="hidden items-center gap-4 md:flex">
              <DropdownMenu>
                <MenuTrigger icon={Users} label="People" />
                <DropdownMenuContent align="start">
                  <DropdownMenuLabel>People</DropdownMenuLabel>
                  {PEOPLE_LINKS.map((link) => (
                    <DropdownMenuItem key={link.href} asChild>
                      <Link href={link.href}>{link.label}</Link>
                    </DropdownMenuItem>
                  ))}
                  {showAdmin ? (
                    <DropdownMenuItem asChild>
                      <Link href="/people/new">New employee</Link>
                    </DropdownMenuItem>
                  ) : null}
                </DropdownMenuContent>
              </DropdownMenu>

              <DropdownMenu>
                <MenuTrigger icon={Calendar} label="Time" />
                <DropdownMenuContent align="start">
                  <DropdownMenuLabel>Time</DropdownMenuLabel>
                  {TIME_LINKS.map((link) => (
                    <DropdownMenuItem key={link.href} asChild>
                      <Link href={link.href}>{link.label}</Link>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>

              <DropdownMenu>
                <MenuTrigger icon={Briefcase} label="Work" />
                <DropdownMenuContent align="start">
                  <DropdownMenuLabel>Hiring and tasks</DropdownMenuLabel>
                  {WORK_LINKS.slice(0, 4).map((link) => (
                    <DropdownMenuItem key={link.href} asChild>
                      <Link href={link.href}>{link.label}</Link>
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                  {WORK_LINKS.slice(4).map((link) => (
                    <DropdownMenuItem key={link.href} asChild>
                      <Link href={link.href}>{link.label}</Link>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>

              {showAdmin ? (
                <DropdownMenu>
                  <MenuTrigger icon={LayoutGrid} label="Admin" />
                  <DropdownMenuContent align="start">
                    <DropdownMenuLabel>Insights</DropdownMenuLabel>
                    {ADMIN_INSIGHT_LINKS.map((link) => (
                      <DropdownMenuItem key={link.href} asChild>
                        <Link href={link.href}>{link.label}</Link>
                      </DropdownMenuItem>
                    ))}
                    <DropdownMenuSeparator />
                    <DropdownMenuLabel>Setup</DropdownMenuLabel>
                    {ADMIN_SETUP_LINKS.map((link) => (
                      <DropdownMenuItem key={link.href} asChild>
                        <Link href={link.href}>{link.label}</Link>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : null}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <SearchTrigger onClick={() => setSearchOpen(true)} />
            <span className="hidden text-sm text-gray-600 lg:inline">
              {email}
            </span>
            <form action={signOutAction} className="hidden md:block">
              <Button type="submit" variant="outline" size="sm">
                Sign Out
              </Button>
            </form>
          </div>
        </div>
      </nav>
      <CommandPalette open={searchOpen} onOpenChange={setSearchOpen} />
    </>
  );
}
