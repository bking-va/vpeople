import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isPeopleOps } from "@/lib/authz";
import { listUpcomingNewHires } from "@/lib/hire-lists";
import { getAuthenticatedViewer } from "@/lib/session-viewer";

export default async function UpcomingNewHiresPage() {
  const authz = await getAuthenticatedViewer();
  if (!authz) redirect("/auth/signin");
  if (!isPeopleOps(authz.viewer)) redirect("/people");

  const rows = await listUpcomingNewHires({ viewer: authz.viewer });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Upcoming new hires</h1>
        <p className="text-muted-foreground">
          Hire date in the next 6 days. List only — no email.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>{rows.length} people</CardTitle>
          <CardDescription>
            <Link href="/ops" className="text-primary hover:underline">
              Back to Needs action
            </Link>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">No matching hires.</p>
          ) : (
            rows.map((row) => (
              <div key={row.id} className="flex justify-between gap-4 text-sm border-b pb-2">
                <div>
                  <Link href={row.href} className="font-medium hover:underline">
                    {row.name}
                  </Link>
                  <p className="text-muted-foreground">{row.jobTitle || "—"}</p>
                </div>
                <span className="text-muted-foreground">{row.hireDate}</span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
