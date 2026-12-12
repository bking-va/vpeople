"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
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
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setResults([]);
      setActiveIndex(0);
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
        setActiveIndex(0);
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

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => Math.min(index + 1, Math.max(results.length - 1, 0)));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter" && results[activeIndex]) {
      event.preventDefault();
      go(results[activeIndex]);
    }
  };

  let runningIndex = -1;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl p-0 gap-0 overflow-hidden">
        <DialogTitle className="sr-only">Search vPeople</DialogTitle>
        <div className="border-b px-3 py-2">
          <Input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Search people, jobs, documents, reports…"
            aria-label="Search"
            className="border-0 shadow-none focus-visible:ring-0"
          />
        </div>
        <div className="max-h-96 overflow-y-auto py-2">
          {loading && results.length === 0 ? (
            <p className="px-4 py-6 text-sm text-muted-foreground">Searching…</p>
          ) : results.length === 0 ? (
            <p className="px-4 py-6 text-sm text-muted-foreground">
              No matches. Try a name, job opening, or page.
            </p>
          ) : (
            grouped.map((group) => (
              <div key={group.type} className="px-2 pb-2">
                <p className="px-2 py-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {TYPE_LABEL[group.type]}
                </p>
                {group.items.map((hit) => {
                  runningIndex += 1;
                  const index = runningIndex;
                  const active = index === activeIndex;
                  return (
                    <button
                      key={hit.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => go(hit)}
                      className={`flex w-full flex-col rounded-md px-2 py-2 text-left text-sm ${
                        active ? "bg-accent" : "hover:bg-accent/60"
                      }`}
                    >
                      <span className="font-medium">{hit.title}</span>
                      {hit.subtitle ? (
                        <span className="text-xs text-muted-foreground">{hit.subtitle}</span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>
        <p className="border-t px-4 py-2 text-xs text-muted-foreground">
          Press Enter to open. Esc to close.
        </p>
      </DialogContent>
    </Dialog>
  );
}

export function SearchTrigger({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-sm text-muted-foreground hover:bg-accent"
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
