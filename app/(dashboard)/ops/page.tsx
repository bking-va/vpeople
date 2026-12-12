import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isPeopleOps } from "@/lib/authz";
import { listNeedsAction } from "@/lib/needs-action";
import { listProbationCheckIns, listUpcomingNewHires } from "@/lib/hire-lists";
import { getAuthenticatedViewer } from "@/lib/session-viewer";
import { NeedsActionList } from "@/components/needs-action-list";

export default async function PeopleOpsNeedsActionPage() {
  const authz = await getAuthenticatedViewer();
  if (!authz) redirect("/auth/signin");
  if (!isPeopleOps(authz.viewer)) redirect("/");

  const [items, probation, upcoming] = await Promise.all([
    listNeedsAction({ viewer: authz.viewer }),
    listProbationCheckIns({ viewer: authz.viewer }),
    listUpcomingNewHires({ viewer: authz.viewer }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Needs action</h1>
        <p className="text-muted-foreground">
          People Ops queue. In-app only — nothing is emailed.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Queue</CardTitle>
          <CardDescription>
            Pending signatures and approvals, overdue tasks, stale New applicants, and
            leavers with open work.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <NeedsActionList items={items} />
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Probation check-ins</CardTitle>
            <CardDescription>
              Hires in the last 14 days who have a manager.{" "}
              <Link href="/people/probation" className="text-primary hover:underline">
                Full list
              </Link>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {probation.length === 0 ? (
              <p className="text-muted-foreground">No recent hires with a manager.</p>
            ) : (
              probation.slice(0, 5).map((row) => (
                <Link key={row.id} href={row.href} className="block hover:underline">
                  {row.name}
                  <span className="text-muted-foreground"> · {row.hireDate}</span>
                </Link>
              ))
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Upcoming new hires</CardTitle>
            <CardDescription>
              Hire date in the next 6 days.{" "}
              <Link href="/people/upcoming-hires" className="text-primary hover:underline">
                Full list
              </Link>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {upcoming.length === 0 ? (
              <p className="text-muted-foreground">No hires in the next 6 days.</p>
            ) : (
              upcoming.slice(0, 5).map((row) => (
                <Link key={row.id} href={row.href} className="block hover:underline">
                  {row.name}
                  <span className="text-muted-foreground"> · {row.hireDate}</span>
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
