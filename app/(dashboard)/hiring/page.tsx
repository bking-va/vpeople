import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { jobOpenings, candidates, offerLetters } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";
import { hiringAccessForEmail } from "@/lib/hiring-access";
import { hiringTimeMetrics } from "@/lib/hiring-metrics";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Briefcase, Users, FileText, TrendingUp } from "lucide-react";
import Link from "next/link";

export default async function HiringPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/auth/signin");
  }

  const isAdmin = session.user.role === "full_admin" || session.user.role === "admin";
  const hiringAccess = session.user.email
    ? await hiringAccessForEmail(session.user.email)
    : { allowed: false };

  const [openPositions] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(jobOpenings)
    .where(eq(jobOpenings.status, "open"));

  const [activeCandidates] = hiringAccess.allowed
    ? await db
        .select({ count: sql<number>`count(*)::int` })
        .from(candidates)
    : [{ count: 0 }];

  const [offersThisMonth] = hiringAccess.allowed
    ? await db
        .select({ count: sql<number>`count(*)::int` })
        .from(offerLetters)
    : [{ count: 0 }];

  const allOpenings = await db
    .select({
      id: jobOpenings.id,
      title: jobOpenings.title,
      status: jobOpenings.status,
      employmentType: jobOpenings.employmentType,
      openDate: jobOpenings.openDate,
    })
    .from(jobOpenings)
    .orderBy(jobOpenings.createdAt);

  const candidatesByStage = hiringAccess.allowed
    ? await db
        .select({
          stage: candidates.stage,
          count: sql<number>`count(*)::int`,
        })
        .from(candidates)
        .groupBy(candidates.stage)
    : [];

  const candidatesBySource = hiringAccess.allowed
    ? await db
        .select({
          source: candidates.source,
          count: sql<number>`count(*)::int`,
        })
        .from(candidates)
        .groupBy(candidates.source)
    : [];

  const stageCounts: Record<string, number> = {};
  candidatesByStage.forEach((row) => {
    stageCounts[row.stage] = row.count;
  });

  const sourceCounts: Record<string, number> = {};
  candidatesBySource.forEach((row) => {
    sourceCounts[row.source] = row.count;
  });

  const timeMetrics = hiringAccess.allowed
    ? await hiringTimeMetrics()
    : { timeToHire: null, timeToFill: null, trueTimeToFill: null };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Hiring & Recruiting</h1>
          <p className="text-muted-foreground">Manage job openings and candidates</p>
        </div>
        <div className="flex gap-2">
          {hiringAccess.allowed && (
            <>
              <Button asChild variant="outline">
                <Link href="/hiring/board">Pipeline board</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/hiring/me">My plate</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/hiring/match">Find candidates</Link>
              </Button>
            </>
          )}
          {isAdmin && (
            <Button asChild>
              <Link href="/hiring/openings/new">
                <Briefcase className="h-4 w-4 mr-2" />
                New Job Opening
              </Link>
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Open Positions</CardTitle>
            <Briefcase className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{openPositions?.count || 0}</div>
            <p className="text-xs text-muted-foreground">
              {openPositions?.count === 0 ? "No active openings" : "Active openings"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Active Candidates</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{activeCandidates?.count || 0}</div>
            <p className="text-xs text-muted-foreground">In pipeline</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Offers Extended</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{offersThisMonth?.count || 0}</div>
            <p className="text-xs text-muted-foreground">Total offers</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Time to Hire</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {timeMetrics.timeToHire == null ? "—" : timeMetrics.timeToHire}
            </div>
            <p className="text-xs text-muted-foreground">
              Applied to Offer Signed
              {timeMetrics.timeToFill != null
                ? ` · fill ${timeMetrics.timeToFill}d`
                : ""}
              {timeMetrics.trueTimeToFill != null
                ? ` · true fill ${timeMetrics.trueTimeToFill}d`
                : ""}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Job Openings</CardTitle>
          <CardDescription>
            Create and manage open positions
          </CardDescription>
        </CardHeader>
        <CardContent>
          {allOpenings.length === 0 ? (
            <div className="text-center py-12">
              <Briefcase className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No Open Positions</h3>
              <p className="text-muted-foreground mb-4">
                Create your first job opening to start receiving applications
              </p>
              {isAdmin && (
                <Button asChild>
                  <Link href="/hiring/openings/new">Create Job Opening</Link>
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {allOpenings.map((opening) => (
                <Link
                  key={opening.id}
                  href={`/hiring/openings/${opening.id}`}
                  className="flex items-center justify-between p-4 border rounded-lg hover:bg-accent"
                >
                  <div>
                    <div className="font-medium">{opening.title}</div>
                    <div className="text-sm text-muted-foreground">
                      {opening.employmentType}
                      {opening.openDate && ` • Posted ${new Date(opening.openDate).toLocaleDateString()}`}
                    </div>
                  </div>
                  <Badge variant={opening.status === "open" ? "default" : "secondary"}>
                    {opening.status}
                  </Badge>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Application Pipeline</CardTitle>
            <CardDescription>
              Candidate status breakdown
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex justify-between items-center p-2">
                <span>New Applications</span>
                <Badge variant="outline">{stageCounts["new"] || 0}</Badge>
              </div>
              <div className="flex justify-between items-center p-2">
                <span>Phone Screen</span>
                <Badge variant="outline">{stageCounts["phone_screen"] || 0}</Badge>
              </div>
              <div className="flex justify-between items-center p-2">
                <span>Interview</span>
                <Badge variant="outline">{stageCounts["interview"] || 0}</Badge>
              </div>
              <div className="flex justify-between items-center p-2">
                <span>Offer</span>
                <Badge variant="outline">{stageCounts["offer"] || 0}</Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Candidate Sources</CardTitle>
            <CardDescription>
              Where candidates are coming from
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex justify-between items-center p-2">
                <span>LinkedIn</span>
                <Badge variant="outline">{sourceCounts["linkedin"] || 0}</Badge>
              </div>
              <div className="flex justify-between items-center p-2">
                <span>Indeed</span>
                <Badge variant="outline">{sourceCounts["indeed"] || 0}</Badge>
              </div>
              <div className="flex justify-between items-center p-2">
                <span>Referral</span>
                <Badge variant="outline">{sourceCounts["referral"] || 0}</Badge>
              </div>
              <div className="flex justify-between items-center p-2">
                <span>Direct</span>
                <Badge variant="outline">{sourceCounts["direct"] || 0}</Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
