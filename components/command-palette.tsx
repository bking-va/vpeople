"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Skeleton } from "@/components/ui/skeleton";
import type { SearchHit } from "@/lib/search";

const TYPE_LABEL: Record<SearchHit["type"], string> = {
  page: "Go to",
  person: "People",
  opening: "Job openings",
  candidate: "Candidates",
  document: "Documents",
  report: "Reports",
};

export function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchHit[]>([]);
  const [loading, setLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setResults([]);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const handle = window.setTimeout(async () => {
      setLoading(true);
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`, {
          signal: controller.signal,
        });
        if (!response.ok) return;
        const data = (await response.json()) as { results?: SearchHit[] };
        setResults(data.results || []);
      } catch (error) {
        if ((error as { name?: string }).name !== "AbortError") {
          setResults([]);
        }
      } finally {
        setLoading(false);
      }
    }, 150);
    return () => {
      window.clearTimeout(handle);
      controller.abort();
    };
  }, [open, query]);

  const grouped = useMemo(() => {
    const groups: Array<{ type: SearchHit["type"]; items: SearchHit[] }> = [];
    for (const hit of results) {
      const last = groups[groups.length - 1];
      if (last && last.type === hit.type) last.items.push(hit);
      else groups.push({ type: hit.type, items: [hit] });
    }
    return groups;
  }, [results]);

  const go = useCallback(
    (hit: SearchHit) => {
      onOpenChange(false);
      router.push(hit.href);
    },
    [onOpenChange, router]
  );

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Search vPeople"
      description="Search people, jobs, documents, reports"
      shouldFilter={false}
    >
      <CommandInput
        value={query}
        onValueChange={setQuery}
        placeholder="Search people, jobs, documents, reports…"
      />
      <CommandList className="max-h-[calc(100dvh-8rem)] sm:max-h-96">
        {loading && results.length === 0 ? (
          <div className="space-y-2 px-3 py-4" aria-label="Searching">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-5/6" />
            <Skeleton className="h-8 w-2/3" />
          </div>
        ) : results.length === 0 ? (
          <CommandEmpty>No matches. Try a name, job opening, or page.</CommandEmpty>
        ) : (
          grouped.map((group) => (
            <CommandGroup key={group.type} heading={TYPE_LABEL[group.type]}>
              {group.items.map((hit) => (
                <CommandItem
                  key={hit.id}
                  value={hit.id}
                  onSelect={() => go(hit)}
                  className="flex flex-col items-start gap-0 py-2"
                >
                  <span className="font-medium">{hit.title}</span>
                  {hit.subtitle ? (
                    <span className="text-xs text-muted-foreground">{hit.subtitle}</span>
                  ) : null}
                </CommandItem>
              ))}
            </CommandGroup>
          ))
        )}
      </CommandList>
      <p className="border-t px-4 py-2 text-xs text-muted-foreground">
        Press Enter to open. Esc to close.
      </p>
    </CommandDialog>
  );
}

export function SearchTrigger({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-md border px-2.5 text-sm text-muted-foreground hover:bg-accent sm:min-h-0 sm:min-w-0 sm:py-1.5"
      aria-label="Open search"
    >
      <Search className="h-4 w-4" />
      <span className="hidden sm:inline">Search</span>
      <kbd className="hidden sm:inline rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium">
        ⌘K
      </kbd>
    </button>
  );
}
