import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { employees } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { hiringAccessForEmail } from "@/lib/hiring-access";
import {
  hiringLeadOpenings,
  staleNewApplicantsForLead,
} from "@/lib/hiring-metrics";
import { STALE_NEW_APPLICANT_HOURS } from "@/lib/pipeline-stages";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";

export default async function HiringLeadPlatePage() {
  const session = await auth();
  if (!session?.user?.email || !session.user.employeeId) {
    redirect("/auth/signin");
  }
  const access = await hiringAccessForEmail(session.user.email);
  if (!access.allowed) {
    redirect("/hiring");
  }

  const [me] = await db
    .select({ id: employees.id })
    .from(employees)
    .where(eq(employees.id, session.user.employeeId))
    .limit(1);
  if (!me) redirect("/hiring");

  const openings = await hiringLeadOpenings(me.id);
  const stale = await staleNewApplicantsForLead(me.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">My hiring plate</h1>
        <p className="text-muted-foreground">
          Openings you lead and New applicants waiting more than {STALE_NEW_APPLICANT_HOURS} hours.
          Alerts stay in vPeople.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>New longer than {STALE_NEW_APPLICANT_HOURS} hours</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {stale.length === 0 ? (
            <p className="text-muted-foreground text-sm">None right now.</p>
          ) : (
            stale.map((row) => (
              <div key={row.id} className="flex justify-between text-sm">
                <Link href={`/hiring/candidates/${row.id}`} className="text-primary hover:underline">
                  {row.firstName} {row.lastName}
                </Link>
                <span className="text-muted-foreground">{row.jobTitle}</span>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>My openings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {openings.length === 0 ? (
            <p className="text-muted-foreground text-sm">You are not the hiring lead on any opening.</p>
          ) : (
            openings.map((opening) => (
              <div key={opening.id} className="flex justify-between text-sm">
                <Link href={`/hiring/openings/${opening.id}`} className="text-primary hover:underline">
                  {opening.title}
                </Link>
                <span className="flex flex-wrap gap-2">
                  {opening.rfrNumber ? <Badge variant="outline">{opening.rfrNumber}</Badge> : null}
                  <Badge variant="secondary">{opening.status}</Badge>
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
