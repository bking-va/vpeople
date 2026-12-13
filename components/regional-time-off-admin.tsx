"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function RegionalTimeOffAdmin({
  groups,
  calendars,
}: {
  groups: Array<{ id: number; name: string; description: string | null }>;
  calendars: Array<{ id: number; name: string; country: string; description: string | null }>;
}) {
  const router = useRouter();
  const [groupName, setGroupName] = useState("");
  const [calendarName, setCalendarName] = useState("");
  const [calendarCountry, setCalendarCountry] = useState("");
  const [memberGroupId, setMemberGroupId] = useState("");
  const [memberEmployeeId, setMemberEmployeeId] = useState("");
  const [saving, setSaving] = useState<"group" | "calendar" | "member" | null>(null);

  const createGroup = async () => {
    if (!groupName.trim()) return;
    setSaving("group");
    try {
      const response = await fetch("/api/settings/employee-groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: groupName.trim() }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "Could not create group");
      }
      setGroupName("");
      router.refresh();
    } catch (error: unknown) {
      alert(error instanceof Error ? error.message : "Could not create group");
    } finally {
      setSaving(null);
    }
  };

  const assignMember = async () => {
    const employeeId = Number(memberEmployeeId);
    if (!Number.isFinite(employeeId) || employeeId <= 0) return;
    setSaving("member");
    try {
      const response = await fetch("/api/settings/employee-groups", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId,
          employeeGroupId: memberGroupId || null,
        }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "Could not assign group");
      }
      setMemberEmployeeId("");
      router.refresh();
    } catch (error: unknown) {
      alert(error instanceof Error ? error.message : "Could not assign group");
    } finally {
      setSaving(null);
    }
  };

  const createCalendar = async () => {
    if (!calendarName.trim() || !calendarCountry.trim()) return;
    setSaving("calendar");
    try {
      const response = await fetch("/api/settings/holiday-calendars", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: calendarName.trim(),
          country: calendarCountry.trim(),
        }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "Could not create calendar");
      }
      setCalendarName("");
      setCalendarCountry("");
      router.refresh();
    } catch (error: unknown) {
      alert(error instanceof Error ? error.message : "Could not create calendar");
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Employee groups</CardTitle>
          <CardDescription>
            Optional buckets such as full-time or contractor. Names are yours to define —
            vPeople does not seed statutory groups.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              value={groupName}
              onChange={(event) => setGroupName(event.target.value)}
              placeholder="Group name"
              className="min-w-0"
            />
            <Button onClick={createGroup} disabled={saving === "group" || !groupName.trim()}>
              Add
            </Button>
          </div>
          {groups.length === 0 ? (
            <p className="text-sm text-muted-foreground">No groups yet.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {groups.map((group) => (
                <li key={group.id} className="rounded-md border px-3 py-2">
                  {group.name}
                </li>
              ))}
            </ul>
          )}
          <div className="space-y-2 border-t pt-3">
            <p className="text-sm font-medium">Put an employee in a group</p>
            <Input
              value={memberEmployeeId}
              onChange={(event) => setMemberEmployeeId(event.target.value)}
              placeholder="Employee ID"
              inputMode="numeric"
            />
            <select
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              value={memberGroupId}
              onChange={(event) => setMemberGroupId(event.target.value)}
            >
              <option value="">No group</option>
              {groups.map((group) => (
                <option key={group.id} value={String(group.id)}>
                  {group.name}
                </option>
              ))}
            </select>
            <Button
              onClick={assignMember}
              disabled={saving === "member" || !memberEmployeeId}
            >
              Save group
            </Button>
          </div>
        </CardContent>
      </Card>
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Holiday calendars</CardTitle>
          <CardDescription>
            Empty calendars per region. Add dates on the Holidays page — none are invented here.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="space-y-1 min-w-0">
              <Label htmlFor="calendarName" className="sr-only">
                Calendar name
              </Label>
              <Input
                id="calendarName"
                value={calendarName}
                onChange={(event) => setCalendarName(event.target.value)}
                placeholder="Calendar name"
              />
            </div>
            <div className="space-y-1 min-w-0">
              <Label htmlFor="calendarCountry" className="sr-only">
                Country
              </Label>
              <Input
                id="calendarCountry"
                value={calendarCountry}
                onChange={(event) => setCalendarCountry(event.target.value)}
                placeholder="Country (CA, US, IN…)"
              />
            </div>
          </div>
          <Button
            onClick={createCalendar}
            disabled={saving === "calendar" || !calendarName.trim() || !calendarCountry.trim()}
          >
            Add calendar
          </Button>
          {calendars.length === 0 ? (
            <p className="text-sm text-muted-foreground">No regional calendars yet.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {calendars.map((calendar) => (
                <li key={calendar.id} className="rounded-md border px-3 py-2">
                  {calendar.name} · {calendar.country}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
