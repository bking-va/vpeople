"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

type Assignment = {
  id: number;
  locationId: number;
  employeeGroupId: number | null;
};

export function TimeOffPolicyAssignment({
  policyId,
  locations,
  groups,
  assignments,
}: {
  policyId: number;
  locations: Array<{ id: number; name: string; country: string }>;
  groups: Array<{ id: number; name: string }>;
  assignments: Assignment[];
}) {
  const router = useRouter();
  const [locationId, setLocationId] = useState("");
  const [employeeGroupId, setEmployeeGroupId] = useState("");
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  const locationName = (id: number) =>
    locations.find((location) => location.id === id)?.name || `Location ${id}`;
  const groupName = (id: number | null) =>
    id == null ? "Any group" : groups.find((group) => group.id === id)?.name || `Group ${id}`;

  const assign = async () => {
    if (!locationId) return;
    setSaving(true);
    setResult(null);
    try {
      const response = await fetch(`/api/settings/time-off-policies/${policyId}/assignments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          locationId: Number(locationId),
          employeeGroupId: employeeGroupId || null,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not assign");
      setResult(
        `Matched ${data.matched} people at this location. Created ${data.balancesCreated} new balances; ${data.reusedExisting} existing (including Bamboo imports) were left unchanged.`
      );
      router.refresh();
    } catch (error: unknown) {
      setResult(error instanceof Error ? error.message : "Could not assign");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Assign by location</CardTitle>
        <CardDescription>
          People at the location (and group, if set) get this policy. Existing balances are
          never overwritten.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2 min-w-0">
            <Label>Location</Label>
            <Select value={locationId} onValueChange={setLocationId}>
              <SelectTrigger>
                <SelectValue placeholder="Choose a location" />
              </SelectTrigger>
              <SelectContent>
                {locations.map((location) => (
                  <SelectItem key={location.id} value={String(location.id)}>
                    {location.name} ({location.country})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2 min-w-0">
            <Label>Limit to group (optional)</Label>
            <Select
              value={employeeGroupId || "none"}
              onValueChange={(value) => setEmployeeGroupId(value === "none" ? "" : value)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Everyone at the location</SelectItem>
                {groups.map((group) => (
                  <SelectItem key={group.id} value={String(group.id)}>
                    {group.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <Button onClick={assign} disabled={saving || !locationId}>
          {saving ? "Assigning…" : "Assign policy"}
        </Button>
        {result ? <p className="text-sm text-muted-foreground">{result}</p> : null}
        <div className="space-y-2">
          {assignments.length === 0 ? (
            <p className="text-sm text-muted-foreground">No locations assigned yet.</p>
          ) : (
            assignments.map((assignment) => (
              <div
                key={assignment.id}
                className="flex flex-wrap items-center gap-2 rounded-md border p-2"
              >
                <span className="font-medium min-w-0 break-words">
                  {locationName(assignment.locationId)}
                </span>
                <Badge variant="outline">{groupName(assignment.employeeGroupId)}</Badge>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}
