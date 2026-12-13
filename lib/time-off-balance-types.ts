export type ProjectableBalance = {
  balanceId: number;
  policyId: number;
  policyName: string;
  policyType: string;
  country: string | null;
  currentBalance: number;
  accrualRate: number | null;
  accrualPeriod: string | null;
  maxCarryover: number | null;
  maxBalance: number | null;
  waitingPeriodDays: number | null;
  hireDate: string | null;
  holidayCalendarId: number | null;
  pendingRequests: Array<{
    startDate: string;
    endDate: string;
    daysRequested: string;
    status: string;
  }>;
};
