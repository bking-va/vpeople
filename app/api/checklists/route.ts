import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { employees } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { getSessionUserPermissions } from "@/lib/permissions";
import { canViewTerminationDetails } from "@/lib/authz";
import {
  isPeopleOps,
  offboardingKindForChecklistCreate,
  regionFromCountry,
} from "@/lib/checklist-match";
import { instantiateChecklist } from "@/lib/checklists";

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.employeeId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [actor] = await db
    .select({ id: employees.id, accessLevel: employees.accessLevel })
    .from(employees)
    .where(eq(employees.id, session.user.employeeId))
    .limit(1);
  const permissions = await getSessionUserPermissions(session);
  if (
    !actor ||
    !isPeopleOps({
      accessLevel: actor.accessLevel,
      canManageUsers: permissions.canManageUsers,
      sessionRole: session.user.role,
    })
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const employeeId = Number(body.employeeId);
  const kind = body.kind === "offboarding" ? "offboarding" : "onboarding";
  const startDate = typeof body.startDate === "string" ? body.startDate : null;
  if (!Number.isFinite(employeeId) || !startDate) {
    return NextResponse.json(
      { error: "employeeId and startDate are required" },
      { status: 400 }
    );
  }

  const [subject] = await db
    .select({ terminationType: employees.terminationType })
    .from(employees)
    .where(eq(employees.id, employeeId))
    .limit(1);
  const kindChoice = offboardingKindForChecklistCreate({
    kind,
    canViewTerminationDetails: canViewTerminationDetails({
      isViewingSelf: false,
      canViewSensitivePersonalInfo: permissions.canViewSensitivePersonalInfo === true,
    }),
    storedTerminationType: subject?.terminationType,
  });
  if (!kindChoice.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const result = await instantiateChecklist({
    employeeId,
    actorId: actor.id,
    kind,
    startDate,
    region: body.region ? regionFromCountry(body.region) : undefined,
    offboardingKind: kindChoice.offboardingKind,
  });

  return NextResponse.json({ created: result.created });
}
