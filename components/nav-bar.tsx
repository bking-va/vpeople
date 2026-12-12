"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Briefcase, Calendar, ChevronDown, LayoutGrid, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CommandPalette, SearchTrigger } from "@/components/command-palette";

type NavBarProps = {
  email: string | null | undefined;
  showAdmin: boolean;
  signOutAction: () => Promise<void>;
};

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
        className="flex items-center gap-1.5 text-sm font-medium text-gray-700 hover:text-primary"
      >
        <Icon className="h-4 w-4" />
        {label}
        <ChevronDown className="h-3 w-3 opacity-60" />
      </button>
    </DropdownMenuTrigger>
  );
}

export function NavBar({ email, showAdmin, signOutAction }: NavBarProps) {
  const [searchOpen, setSearchOpen] = useState(false);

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
      <nav className="border-b bg-white">
        <div className="container mx-auto flex h-16 items-center justify-between px-4 gap-4">
          <div className="flex items-center gap-6 min-w-0">
            <Link href="/" className="text-xl font-bold text-primary shrink-0">
              vPeople
            </Link>
            <div className="flex items-center gap-4">
              <DropdownMenu>
                <MenuTrigger icon={Users} label="People" />
                <DropdownMenuContent align="start">
                  <DropdownMenuLabel>People</DropdownMenuLabel>
                  <DropdownMenuItem asChild>
                    <Link href="/people">Employee list</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/people/directory">Directory</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/org-chart">Org chart</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/seats">Seats</Link>
                  </DropdownMenuItem>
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
                  <DropdownMenuItem asChild>
                    <Link href="/time-off">Time off</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/time-off/calendar">Who&apos;s out</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/time-tracking">Time tracking</Link>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              <DropdownMenu>
                <MenuTrigger icon={Briefcase} label="Work" />
                <DropdownMenuContent align="start">
                  <DropdownMenuLabel>Hiring and tasks</DropdownMenuLabel>
                  <DropdownMenuItem asChild>
                    <Link href="/hiring">Hiring</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/tasks">Tasks</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/onboarding">Onboarding</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/offboarding">Offboarding</Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href="/files">Files</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/training">Training</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/assets">Assets</Link>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              {showAdmin ? (
                <DropdownMenu>
                  <MenuTrigger icon={LayoutGrid} label="Admin" />
                  <DropdownMenuContent align="start">
                    <DropdownMenuLabel>Insights</DropdownMenuLabel>
                    <DropdownMenuItem asChild>
                      <Link href="/reports">Reports</Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/enps">eNPS</Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuLabel>Setup</DropdownMenuLabel>
                    <DropdownMenuItem asChild>
                      <Link href="/settings">Settings</Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/admin">Org lists</Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/approvals">Approvals</Link>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <SearchTrigger onClick={() => setSearchOpen(true)} />
            <span className="hidden lg:inline text-sm text-gray-600">{email}</span>
            <form action={signOutAction}>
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
