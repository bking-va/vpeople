import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isPeopleOps } from "@/lib/authz";
import { listProbationCheckIns } from "@/lib/hire-lists";
import { getAuthenticatedViewer } from "@/lib/session-viewer";

export default async function ProbationCheckInsPage() {
  const authz = await getAuthenticatedViewer();
  if (!authz) redirect("/auth/signin");
  if (!isPeopleOps(authz.viewer)) redirect("/people");

  const rows = await listProbationCheckIns({ viewer: authz.viewer });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Probation check-ins</h1>
        <p className="text-muted-foreground">
          Hires in the last 14 days with a manager. List only — no email.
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
                  <p className="text-muted-foreground">
                    {row.jobTitle || "—"} · Manager {row.managerName || "—"}
                  </p>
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
