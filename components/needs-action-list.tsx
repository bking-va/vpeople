"use client";

import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import type { NeedsActionItem } from "@/lib/needs-action";

export function NeedsActionList({ items }: { items: NeedsActionItem[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(async (
    item: NeedsActionItem,
    decision?: "approve" | "reject"
  ) => {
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
      if (item.action === "review_profile_change" && item.profileChangeId != null) {
        const response = await fetch(`/api/profile-changes/${item.profileChangeId}/review`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: decision === "reject" ? "reject" : "approve" }),
        });
        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.error || "Review failed");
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
  }, [router]);

  const columns = useMemo<ColumnDef<NeedsActionItem>[]>(
    () => [
      {
        accessorKey: "title",
        header: "Item",
        cell: ({ row }) => (
          <div>
            <Link href={row.original.href} className="font-medium text-sm hover:underline">
              {row.original.title}
            </Link>
            <p className="text-xs text-muted-foreground">{row.original.subtitle}</p>
            {row.original.detail ? (
              <p className="mt-1 max-w-md whitespace-pre-wrap break-words text-xs text-muted-foreground">
                {row.original.detail}
              </p>
            ) : null}
          </div>
        ),
      },
      {
        id: "action",
        header: "",
        cell: ({ row }) => {
          const item = row.original;
          if (item.action === "open") {
            return (
              <div className="flex justify-end">
                <Button asChild size="sm" variant="outline">
                  <Link href={item.href}>Open</Link>
                </Button>
              </div>
            );
          }
          if (item.action === "review_profile_change") {
            return (
              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  size="sm"
                  disabled={busyId === item.id}
                  onClick={() => run(item, "approve")}
                >
                  Approve
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busyId === item.id}
                  onClick={() => run(item, "reject")}
                >
                  Reject
                </Button>
              </div>
            );
          }
          return (
            <div className="flex justify-end">
              <Button
                size="sm"
                variant={item.action === "approve" ? "default" : "outline"}
                disabled={busyId === item.id}
                onClick={() => run(item)}
              >
                {item.action === "approve" ? "Approve" : "Mark done"}
              </Button>
            </div>
          );
        },
      },
    ],
    [busyId, run]
  );

  if (items.length === 0) {
    return <p className="text-sm text-muted-foreground">Nothing needs action right now.</p>;
  }

  return (
    <div className="space-y-3">
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <DataTable
        columns={columns}
        data={items}
        density="comfortable"
        getRowId={(item) => item.id}
      />
    </div>
  );
}
