"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { NeedsActionItem } from "@/lib/needs-action";

export function NeedsActionList({ items }: { items: NeedsActionItem[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (item: NeedsActionItem) => {
    if (item.action === "open") return;
    setBusyId(item.id);
    setError(null);
    try {
      if (item.action === "approve" && item.requestId != null && item.stepOrder != null) {
        const response = await fetch("/api/approvals/approve", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ requestId: item.requestId, stepOrder: item.stepOrder }),
        });
        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.error || "Approve failed");
        }
      }
      if (item.action === "complete" && item.taskId != null) {
        const response = await fetch(`/api/tasks/${item.taskId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "completed" }),
        });
        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.error || "Could not mark done");
        }
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusyId(null);
    }
  };

  if (items.length === 0) {
    return <p className="text-sm text-muted-foreground">Nothing needs action right now.</p>;
  }

  return (
    <div className="space-y-3">
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {items.map((item) => (
        <div
          key={item.id}
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"
        >
          <div>
            <Link href={item.href} className="font-medium text-sm hover:underline">
              {item.title}
            </Link>
            <p className="text-xs text-muted-foreground">{item.subtitle}</p>
          </div>
          {item.action === "open" ? (
            <Button asChild size="sm" variant="outline">
              <Link href={item.href}>Open</Link>
            </Button>
          ) : (
            <Button
              size="sm"
              variant={item.action === "approve" ? "default" : "outline"}
              disabled={busyId === item.id}
              onClick={() => run(item)}
            >
              {item.action === "approve" ? "Approve" : "Mark done"}
            </Button>
          )}
        </div>
      ))}
    </div>
  );
}
