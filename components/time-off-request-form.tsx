"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  parsePolicyDate,
  projectBalance,
  usageEventsFromPending,
} from "@/lib/time-off-policy-math";
import type { ProjectableBalance } from "@/lib/time-off-balance-types";

export function TimeOffRequestForm({
  employeeId: _employeeId,
  balances,
  embedded = false,
}: {
  employeeId: number;
  balances: ProjectableBalance[];
  embedded?: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedPolicyId, setSelectedPolicyId] = useState<string>("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const selectedBalance = balances.find(
    (balance) => balance.policyId.toString() === selectedPolicyId
  );

  const requestedDays = useMemo(() => {
    if (!startDate || !endDate) return 0;
    const start = new Date(startDate);
    const end = new Date(endDate);
    const diffTime = Math.abs(end.getTime() - start.getTime());
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
  }, [startDate, endDate]);

  const projection = useMemo(() => {
    if (!selectedBalance || !startDate) return null;
    const asOf = new Date();
    const until = parsePolicyDate(startDate);
    if (!until) return null;
    return projectBalance({
      currentBalance: selectedBalance.currentBalance,
      asOf,
      until,
      accrualRate: selectedBalance.accrualRate,
      accrualPeriod: selectedBalance.accrualPeriod,
      maxCarryover: selectedBalance.maxCarryover,
      maxBalance: selectedBalance.maxBalance,
      waitingPeriodDays: selectedBalance.waitingPeriodDays,
      hireDate: selectedBalance.hireDate,
      usageEvents: usageEventsFromPending(
        selectedBalance.pendingRequests,
        asOf,
        until
      ),
    });
  }, [selectedBalance, startDate]);

  const availableBalance = projection?.projected ?? selectedBalance?.currentBalance ?? 0;
  const balanceAfter = availableBalance - requestedDays;
  const hasInsufficient = Boolean(selectedPolicyId && startDate && endDate && balanceAfter < 0);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!selectedPolicyId || !startDate || !endDate) {
      setError("Please fill in all required fields");
      return;
    }

    if (hasInsufficient) {
      setError("Insufficient balance for this request");
      return;
    }

    setLoading(true);
    setError(null);

    const formData = new FormData(e.currentTarget);

    try {
      const response = await fetch("/api/time-off/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          policyId: parseInt(selectedPolicyId, 10),
          startDate,
          endDate,
          reason: formData.get("reason"),
          notes: formData.get("notes"),
        }),
      });

      if (!response.ok) {
        const payload = await response.json();
        throw new Error(payload.error || "Failed to submit request");
      }

      if (!embedded) {
        router.push("/time-off");
      } else {
        setStartDate("");
        setEndDate("");
        setLoading(false);
      }
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to submit request");
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 overflow-x-clip">
      <Card className="overflow-x-clip">
        <CardHeader>
          <CardTitle>Time Off Request Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2 min-w-0">
            <Label htmlFor="policyId">Time Off Type *</Label>
            <Select
              name="policyId"
              value={selectedPolicyId}
              onValueChange={setSelectedPolicyId}
              required
            >
              <SelectTrigger>
                <SelectValue placeholder="Select time off type" />
              </SelectTrigger>
              <SelectContent>
                {balances.map((balance) => (
                  <SelectItem
                    key={balance.policyId}
                    value={balance.policyId.toString()}
                  >
                    {balance.policyName} - {balance.currentBalance.toFixed(1)} days available
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2 min-w-0">
              <Label htmlFor="startDate">Start Date *</Label>
              <Input
                id="startDate"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2 min-w-0">
              <Label htmlFor="endDate">End Date *</Label>
              <Input
                id="endDate"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                min={startDate}
                required
              />
            </div>
          </div>

          {selectedPolicyId && startDate && endDate && (
            <div className="p-4 border rounded-lg space-y-2">
              <div className="flex justify-between text-sm gap-2">
                <span>Days requested</span>
                <span className="font-medium tabular-nums">{requestedDays}</span>
              </div>
              <div className="flex justify-between text-sm gap-2">
                <span>Current balance</span>
                <span className="font-medium tabular-nums">
                  {selectedBalance?.currentBalance.toFixed(1)}
                </span>
              </div>
              <div className="flex justify-between text-sm gap-2">
                <span>Projected on start date</span>
                <span className="font-medium tabular-nums">
                  {availableBalance.toFixed(1)}
                  {projection && projection.accrued > 0
                    ? ` (+${projection.accrued.toFixed(1)} accrued)`
                    : ""}
                </span>
              </div>
              <div className="flex justify-between text-sm font-medium gap-2">
                <span>After this request</span>
                <span className={hasInsufficient ? "text-destructive" : "text-emerald-700"}>
                  {balanceAfter.toFixed(1)}
                  {hasInsufficient && (
                    <Badge variant="destructive" className="ml-2">
                      Insufficient
                    </Badge>
                  )}
                </span>
              </div>
              {projection && !projection.eligible ? (
                <p className="text-sm text-destructive">This policy is still in its waiting period.</p>
              ) : null}
            </div>
          )}

          <div className="space-y-2 min-w-0">
            <Label htmlFor="reason">Reason</Label>
            <Select name="reason">
              <SelectTrigger>
                <SelectValue placeholder="Select reason (optional)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="vacation">Vacation</SelectItem>
                <SelectItem value="personal">Personal</SelectItem>
                <SelectItem value="sick">Sick Leave</SelectItem>
                <SelectItem value="family">Family</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              name="notes"
              rows={3}
              placeholder="Add any additional details about your time-off request..."
            />
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded text-red-800 text-sm">
              {error}
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={loading || hasInsufficient || Boolean(projection && !projection.eligible)}>
              {loading ? "Submitting..." : "Submit Request"}
            </Button>
            {embedded ? null : (
              <Button
                type="button"
                variant="outline"
                onClick={() => router.back()}
              >
                Cancel
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
