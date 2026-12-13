import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { TimeOffRequestForm } from "@/components/time-off-request-form";
import { loadProjectableBalances } from "@/lib/time-off-projection";

export default async function TimeOffRequestPage() {
  const session = await auth();
  if (!session?.user?.employeeId) {
    redirect("/auth/signin");
  }

  const balances = await loadProjectableBalances(session.user.employeeId);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Request Time Off</h1>
        <p className="text-muted-foreground">
          Live balance preview includes projected accrual through your start date
        </p>
      </div>

      {balances.length === 0 ? (
        <Card>
          <CardContent className="py-12">
            <div className="text-center">
              <p className="text-lg font-semibold mb-2">No Time Off Policies</p>
              <p className="text-muted-foreground">
                You don&apos;t have any time-off policies assigned yet. Contact People Ops to get set up.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <TimeOffRequestForm employeeId={session.user.employeeId} balances={balances} />
      )}
    </div>
  );
}
