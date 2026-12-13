"use client";

import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  parsePolicyDate,
  projectBalance,
  usageEventsFromPending,
} from "@/lib/time-off-policy-math";
import type { ProjectableBalance } from "@/lib/time-off-balance-types";

function utcToday(): string {
  return new Date().toISOString().slice(0, 10);
}

export function TimeOffBalanceProjector({
  balances,
}: {
  balances: ProjectableBalance[];
}) {
  const [until, setUntil] = useState(utcToday());

  const projections = useMemo(() => {
    const asOf = new Date();
    const untilDate = parsePolicyDate(until);
    if (!untilDate) {
      return balances.map((balance) => ({
        balance,
        result: {
          projected: balance.currentBalance,
          accrued: 0,
          forfeited: 0,
          eligible: true,
          periods: 0,
        },
      }));
    }
    return balances.map((balance) => ({
      balance,
      result: projectBalance({
        currentBalance: balance.currentBalance,
        asOf,
        until: untilDate,
        accrualRate: balance.accrualRate,
        accrualPeriod: balance.accrualPeriod,
        maxCarryover: balance.maxCarryover,
        maxBalance: balance.maxBalance,
        waitingPeriodDays: balance.waitingPeriodDays,
        hireDate: balance.hireDate,
        usageEvents: usageEventsFromPending(
          balance.pendingRequests,
          asOf,
          untilDate
        ),
      }),
    }));
  }, [balances, until]);

  if (balances.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No time-off policies assigned yet.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1 min-w-0">
          <Label htmlFor="projectUntil">Projected balance on</Label>
          <Input
            id="projectUntil"
            type="date"
            value={until}
            onChange={(event) => setUntil(event.target.value)}
            className="max-w-xs"
          />
        </div>
        <p className="text-xs text-muted-foreground max-w-md">
          Uses the policy&apos;s accrual frequency, carryover cap, and waiting period.
          Empty rates stay at the current balance.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {projections.map(({ balance, result }) => (
          <Card key={balance.balanceId} className="min-w-0">
            <CardHeader className="pb-2">
              <CardTitle className="text-base break-words">{balance.policyName}</CardTitle>
              <p className="text-xs text-muted-foreground">
                {balance.policyType}
                {balance.country ? ` · ${balance.country}` : ""}
              </p>
            </CardHeader>
            <CardContent className="space-y-2">
              <div>
                <p className="text-xs text-muted-foreground">Current</p>
                <p className="text-2xl font-semibold tabular-nums">
                  {balance.currentBalance.toFixed(1)}
                  <span className="text-sm font-normal text-muted-foreground"> days</span>
                </p>
              </div>
              <div className="rounded-md bg-muted/60 p-3">
                <p className="text-xs text-muted-foreground">On {until}</p>
                <p className="text-xl font-semibold tabular-nums">
                  {result.projected.toFixed(1)}
                  <span className="text-sm font-normal text-muted-foreground"> days</span>
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {result.eligible ? "Eligible" : "Waiting period"}
                  {result.accrued > 0 ? ` · +${result.accrued.toFixed(1)} accrued` : ""}
                  {result.forfeited > 0
                    ? ` · −${result.forfeited.toFixed(1)} carryover`
                    : ""}
                </p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
