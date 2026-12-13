"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { profileChangeFieldDiffs, profileChangeTitle } from "@/lib/self-service";

export type ProfileChangeReviewItem = {
  id: number;
  fieldGroup: string;
  payload: Record<string, unknown>;
  previousValues: Record<string, unknown> | null;
};

export function ProfileChangeReviewPanel({
  requests,
}: {
  requests: ProfileChangeReviewItem[];
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (requests.length === 0) return null;

  const review = async (id: number, action: "approve" | "reject") => {
    setBusyId(id);
    setError(null);
    try {
      const response = await fetch(`/api/profile-changes/${id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "Review failed");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Review failed");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Card className="overflow-x-clip">
      <CardHeader>
        <CardTitle>Pending profile changes</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        {requests.map((request) => {
          const diffs = profileChangeFieldDiffs({
            group: request.fieldGroup,
            payload: request.payload,
            previousValues: request.previousValues,
          });
          return (
            <div
              key={request.id}
              className="space-y-3 rounded-md border p-3"
            >
              <p className="text-sm font-medium">
                {profileChangeTitle(request.fieldGroup)}
              </p>
              <dl className="space-y-2 text-sm">
                {diffs.map((row) => (
                  <div key={row.label} className="min-w-0">
                    <dt className="text-xs text-muted-foreground">{row.label}</dt>
                    <dd className="break-words">
                      <span className="text-muted-foreground">{row.from}</span>
                      {" → "}
                      <span className="font-medium">{row.to}</span>
                    </dd>
                  </div>
                ))}
              </dl>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  disabled={busyId === request.id}
                  onClick={() => review(request.id, "approve")}
                >
                  Approve
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busyId === request.id}
                  onClick={() => review(request.id, "reject")}
                >
                  Reject
                </Button>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
