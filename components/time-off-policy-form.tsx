"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export type TimeOffPolicyFormPolicy = {
  id: number;
  name: string;
  policyType: string;
  country: string | null;
  employeeGroupId: number | null;
  waitingPeriodDays: number | null;
  holidayCalendarId: number | null;
  accrualRate: string | null;
  accrualPeriod: string | null;
  maxCarryover: string | null;
  maxBalance: string | null;
  requiresApproval: boolean | null;
  description: string | null;
};

export function TimeOffPolicyForm({
  policy,
  groups = [],
  calendars = [],
}: {
  policy?: TimeOffPolicyFormPolicy;
  groups?: Array<{ id: number; name: string }>;
  calendars?: Array<{ id: number; name: string; country: string }>;
}) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    name: policy?.name || "",
    policyType: policy?.policyType || "vacation",
    country: policy?.country || "",
    employeeGroupId: policy?.employeeGroupId ? String(policy.employeeGroupId) : "",
    waitingPeriodDays: policy?.waitingPeriodDays != null ? String(policy.waitingPeriodDays) : "",
    holidayCalendarId: policy?.holidayCalendarId ? String(policy.holidayCalendarId) : "",
    accrualRate: policy?.accrualRate || "",
    accrualPeriod: policy?.accrualPeriod || "monthly",
    maxCarryover: policy?.maxCarryover || "",
    maxBalance: policy?.maxBalance || "",
    requiresApproval: policy?.requiresApproval !== false,
    description: policy?.description || "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const url = policy
        ? `/api/settings/time-off-policies/${policy.id}`
        : `/api/settings/time-off-policies`;

      const response = await fetch(url, {
        method: policy ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          accrualRate: formData.accrualRate || null,
          maxCarryover: formData.maxCarryover || null,
          maxBalance: formData.maxBalance || null,
          country: formData.country || null,
          employeeGroupId: formData.employeeGroupId || null,
          waitingPeriodDays: formData.waitingPeriodDays || null,
          holidayCalendarId: formData.holidayCalendarId || null,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to save policy");
      }

      router.push("/settings/time-off-policies");
      router.refresh();
    } catch (error: unknown) {
      alert(error instanceof Error ? error.message : "Failed to save policy");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <Card>
        <CardHeader>
          <CardTitle>{policy ? "Edit Policy" : "Create Policy"}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Leave rates, caps, and waiting periods empty until People Ops confirms the
            values. Imported Bamboo policies keep their existing numbers.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2 min-w-0">
              <Label htmlFor="name">Policy Name *</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
                placeholder="e.g. Vacation - Canada"
              />
            </div>

            <div className="space-y-2 min-w-0">
              <Label htmlFor="policyType">Policy Type *</Label>
              <Select
                value={formData.policyType}
                onValueChange={(value) => setFormData({ ...formData, policyType: value })}
              >
                <SelectTrigger id="policyType">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="vacation">Vacation</SelectItem>
                  <SelectItem value="sick">Sick Leave</SelectItem>
                  <SelectItem value="personal">Personal Days</SelectItem>
                  <SelectItem value="parental">Parental Leave</SelectItem>
                  <SelectItem value="bereavement">Bereavement</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2 min-w-0">
              <Label htmlFor="country">Region / country</Label>
              <Input
                id="country"
                value={formData.country}
                onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                placeholder="Canada, US, India…"
              />
            </div>

            <div className="space-y-2 min-w-0">
              <Label htmlFor="employeeGroupId">Employee group</Label>
              <Select
                value={formData.employeeGroupId || "none"}
                onValueChange={(value) =>
                  setFormData({
                    ...formData,
                    employeeGroupId: value === "none" ? "" : value,
                  })
                }
              >
                <SelectTrigger id="employeeGroupId">
                  <SelectValue placeholder="Any group" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Any group</SelectItem>
                  {groups.map((group) => (
                    <SelectItem key={group.id} value={String(group.id)}>
                      {group.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2 min-w-0">
              <Label htmlFor="waitingPeriodDays">Waiting period (days)</Label>
              <Input
                id="waitingPeriodDays"
                type="number"
                min="0"
                step="1"
                value={formData.waitingPeriodDays}
                onChange={(e) =>
                  setFormData({ ...formData, waitingPeriodDays: e.target.value })
                }
                placeholder="Leave empty if none"
              />
            </div>

            <div className="space-y-2 min-w-0">
              <Label htmlFor="holidayCalendarId">Holiday calendar</Label>
              <Select
                value={formData.holidayCalendarId || "none"}
                onValueChange={(value) =>
                  setFormData({
                    ...formData,
                    holidayCalendarId: value === "none" ? "" : value,
                  })
                }
              >
                <SelectTrigger id="holidayCalendarId">
                  <SelectValue placeholder="Company-wide holidays" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Company-wide holidays</SelectItem>
                  {calendars.map((calendar) => (
                    <SelectItem key={calendar.id} value={String(calendar.id)}>
                      {calendar.name} ({calendar.country})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2 min-w-0">
              <Label htmlFor="accrualRate">Accrual rate (days per period)</Label>
              <Input
                id="accrualRate"
                type="number"
                step="0.01"
                value={formData.accrualRate}
                onChange={(e) => setFormData({ ...formData, accrualRate: e.target.value })}
                placeholder="Leave empty until confirmed"
              />
            </div>

            <div className="space-y-2 min-w-0">
              <Label htmlFor="accrualPeriod">Accrual frequency</Label>
              <Select
                value={formData.accrualPeriod}
                onValueChange={(value) => setFormData({ ...formData, accrualPeriod: value })}
              >
                <SelectTrigger id="accrualPeriod">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="biweekly">Biweekly</SelectItem>
                  <SelectItem value="annual">Annual</SelectItem>
                  <SelectItem value="none">None (fixed balance)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2 min-w-0">
              <Label htmlFor="maxBalance">Max balance (days)</Label>
              <Input
                id="maxBalance"
                type="number"
                step="0.1"
                value={formData.maxBalance}
                onChange={(e) => setFormData({ ...formData, maxBalance: e.target.value })}
                placeholder="Leave empty for no cap"
              />
            </div>
            <div className="space-y-2 min-w-0">
              <Label htmlFor="maxCarryover">Carryover cap (days)</Label>
              <Input
                id="maxCarryover"
                type="number"
                step="0.1"
                value={formData.maxCarryover}
                onChange={(e) => setFormData({ ...formData, maxCarryover: e.target.value })}
                placeholder="Leave empty for unlimited"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Eligibility notes for this region or group"
              rows={3}
            />
          </div>

          <div className="flex items-center space-x-2">
            <Checkbox
              id="requiresApproval"
              checked={formData.requiresApproval}
              onCheckedChange={(checked) =>
                setFormData({ ...formData, requiresApproval: checked as boolean })
              }
            />
            <Label htmlFor="requiresApproval" className="cursor-pointer">
              Requires manager approval
            </Label>
          </div>

          <div className="flex flex-wrap gap-2 pt-4">
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Saving..." : policy ? "Update Policy" : "Create Policy"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => router.back()}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
