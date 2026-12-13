import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import {
  employees,
  departments,
  divisions,
  locations,
  jobFamilies,
  jobLevels,
  jobHistory,
  compensationHistory,
  bonusDetails,
  equityGrants,
  timeOffBalances,
  timeOffPolicies,
  timeOffRequests,
  timeOffBalanceAdjustments,
  employmentStatusHistory,
  emergencyContacts,
  profileChangeRequests,
  employeeNotes,
  employeeTasks,
  employeeTeams,
  teams,
  documents,
  employeeEducation,
  employeeVisas,
  employeeAssets,
  employeeCompensationTableRows,
  employeeDependents,
} from "@/lib/db/schema";
import { eq, desc, inArray, not } from "drizzle-orm";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDate, calculateTenure } from "@/lib/utils";
import { formatEmploymentStatus } from "@/lib/utils/formatters";
import { auth } from "@/lib/auth";
import { getSessionUserPermissions } from "@/lib/permissions";
import {
  canViewBambooCompensationTables,
  canViewDependents,
  canViewEeoDemographics,
  canViewImmigrationNumbers,
  canViewIssuedLetterBody,
  canViewPrivateDocuments,
  canViewTerminationDetails,
  canViewTimeOffLedger,
  isVendastaWorkEmail,
  redactTerminationDetails,
  redactVisaDocumentNumber,
  visibleProfileEmail,
} from "@/lib/authz";
import { employeeInScope, scopedEmployeeIds } from "@/lib/employee-scope";
import {
  isPeopleOps,
  offboardingTaskDisplayTitle,
  offboardingTaskVisibleOnProfile,
} from "@/lib/checklist-match";
import { countDownlines } from "@/lib/org-chart";
import { canManageAccessScopes } from "@/lib/access-scopes";
import { latestRequestsByDocumentIds } from "@/lib/signature-requests";
import { isVsignConfigured } from "@/lib/vsign/client";
import Link from "next/link";
import {
  compensationTableLabel,
  isVisibleCompensationTableField,
} from "@/lib/bamboo-sync/map-comp-tables";
import { ProfileDocuments } from "@/components/profile-documents";
import { CustomFieldsDisplay } from "@/components/custom-fields-display";
import { CompensationEditForm } from "@/components/compensation-edit-form";
import { FxRatesFootnote, PayAmount } from "@/components/pay-amount";
import { compensationTableFieldCurrency, isCompensationTableMoneyField } from "@/lib/fx";
import { getLatestFxRates } from "@/lib/fx-rates";
import { JobInfoEditForm } from "@/components/job-info-edit-form";
import { EmploymentStatusForm } from "@/components/employment-status-form";
import { PromotionForm } from "@/components/promotion-form";
import { Button } from "@/components/ui/button";
import { getEmployeeTimeline } from "@/lib/timeline";
import { ProfileTimeline } from "@/components/profile-timeline";
import { InlineProfileField } from "@/components/inline-profile-field";
import { SelfServiceChangeForm } from "@/components/self-service-change-form";
import { ProfileChangeReviewPanel } from "@/components/profile-change-review";
import { TimeOffRequestForm } from "@/components/time-off-request-form";
import {
  canReviewProfileChange,
  canSeeProfileChangePayload,
  isProfileChangeGroup,
  type ProfileChangeGroup,
} from "@/lib/self-service";

export default async function EmployeeProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const session = await auth();
  if (!session?.user) {
    redirect("/auth/signin");
  }

  const { id } = await params;
  const { tab } = await searchParams;
  const employeeId = parseInt(id);

  if (isNaN(employeeId)) {
    notFound();
  }

  // Only select safe fields initially (exclude sin, ssn, etc.)
  const [employee] = await db
    .select({
      id: employees.id,
      employeeNumber: employees.employeeNumber,
      userId: employees.userId,
      firstName: employees.firstName,
      middleName: employees.middleName,
      lastName: employees.lastName,
      preferredName: employees.preferredName,
      pronouns: employees.pronouns,
      email: employees.email,
      personalEmail: employees.personalEmail,
      workPhone: employees.workPhone,
      mobilePhone: employees.mobilePhone,
      homePhone: employees.homePhone,
      extension: employees.extension,
      jobTitle: employees.jobTitle,
      departmentId: employees.departmentId,
      divisionId: employees.divisionId,
      locationId: employees.locationId,
      managerId: employees.managerId,
      hireDate: employees.hireDate,
      originalHireDate: employees.originalHireDate,
      employmentStatus: employees.employmentStatus,
      terminationDate: employees.terminationDate,
      jobFamilyId: employees.jobFamilyId,
      jobLevelId: employees.jobLevelId,
      accessLevel: employees.accessLevel,
      photoUrl: employees.photoUrl,
      linkedInUrl: employees.linkedInUrl,
      twitterUrl: employees.twitterUrl,
      payGroup: employees.payGroup,
      flsaExempt: employees.flsaExempt,
      standardHoursPerWeek: employees.standardHoursPerWeek,
      timeTrackingEnabled: employees.timeTrackingEnabled,
      githubUrl: employees.githubUrl,
      addressStreet1: employees.addressStreet1,
      addressStreet2: employees.addressStreet2,
      addressCity: employees.addressCity,
      addressProvince: employees.addressProvince,
      addressPostalCode: employees.addressPostalCode,
      addressCountry: employees.addressCountry,
      birthDate: employees.birthDate,
      gender: employees.gender,
      maritalStatus: employees.maritalStatus,
      nationality: employees.nationality,
      citizenship: employees.citizenship,
      dietaryRestrictions: employees.dietaryRestrictions,
      tshirtSize: employees.tshirtSize,
      createdAt: employees.createdAt,
      updatedAt: employees.updatedAt,
    })
    .from(employees)
    .where(eq(employees.id, employeeId))
    .limit(1);

  if (!employee) {
    notFound();
  }

  if (!session.user.employeeId) {
    redirect("/auth/signin");
  }
  const [actor] = await db
    .select({
      id: employees.id,
      email: employees.email,
      accessLevel: employees.accessLevel,
    })
    .from(employees)
    .where(eq(employees.id, session.user.employeeId))
    .limit(1);
  if (!actor) {
    redirect("/auth/signin");
  }
  const actorPermissions = await getSessionUserPermissions(session);
  const allowed = await scopedEmployeeIds({
    employeeId: actor.id,
    accessLevel: actor.accessLevel,
    canManageUsers: actorPermissions.canManageUsers,
  });
  if (!employeeInScope(employeeId, allowed)) {
    notFound();
  }

  const [dept, div, loc, family, level, manager] = await Promise.all([
    employee.departmentId
      ? db.select().from(departments).where(eq(departments.id, employee.departmentId)).limit(1)
      : Promise.resolve([null]),
    employee.divisionId
      ? db.select().from(divisions).where(eq(divisions.id, employee.divisionId)).limit(1)
      : Promise.resolve([null]),
    employee.locationId
      ? db.select().from(locations).where(eq(locations.id, employee.locationId)).limit(1)
      : Promise.resolve([null]),
    employee.jobFamilyId
      ? db.select().from(jobFamilies).where(eq(jobFamilies.id, employee.jobFamilyId)).limit(1)
      : Promise.resolve([null]),
    employee.jobLevelId
      ? db.select().from(jobLevels).where(eq(jobLevels.id, employee.jobLevelId)).limit(1)
      : Promise.resolve([null]),
      employee.managerId
      ? db
          .select({
            id: employees.id,
            firstName: employees.firstName,
            lastName: employees.lastName,
          })
          .from(employees)
          .where(eq(employees.id, employee.managerId))
          .limit(1)
      : Promise.resolve([null]),
  ]);

  const reportingGraph = await db
    .select({
      id: employees.id,
      jobTitle: employees.jobTitle,
      managerId: employees.managerId,
      employmentStatus: employees.employmentStatus,
    })
    .from(employees)
    .where(not(eq(employees.employmentStatus, "terminated")));
  const downline = countDownlines(reportingGraph).get(employeeId) ?? {
    directReports: 0,
    totalDownline: 0,
  };

  const jobHistoryRecords = await db
    .select()
    .from(jobHistory)
    .where(eq(jobHistory.employeeId, employeeId))
    .orderBy(desc(jobHistory.effectiveDate));

  const isViewingSelf = session.user.employeeId === employeeId;
  const isManager = employee.managerId === session.user.employeeId;

  // Get DB-backed permissions
  const permissions = await getSessionUserPermissions(session);
  
  // Allow viewing own data or use DB permissions
  const canViewCompensation = canViewBambooCompensationTables({
    isViewingSelf,
    canViewCompensation: permissions.canViewCompensation,
  });
  const canEditCompensation = permissions.canEditCompensation;
  const canViewSensitivePersonalInfo = isViewingSelf || permissions.canViewSensitivePersonalInfo;
  const canSeeEeo = canViewEeoDemographics({
    canViewSensitivePersonalInfo: permissions.canViewSensitivePersonalInfo,
  });
  const canSeeDependents = canViewDependents({
    isViewingSelf,
    canViewSensitivePersonalInfo: permissions.canViewSensitivePersonalInfo,
  });
  const canViewTermDetails = canViewTerminationDetails({
    isViewingSelf,
    canViewSensitivePersonalInfo: permissions.canViewSensitivePersonalInfo,
  });
  const canEditEmployee = isViewingSelf || permissions.canManageUsers;
  const canHrEditProfile = Boolean(permissions.canManageUsers);
  const canSelfService = isViewingSelf;
  const displayEmail = visibleProfileEmail(employee.email, {
    isViewingSelf,
    canViewSensitivePersonalInfo: permissions.canViewSensitivePersonalInfo,
  });
  const displayPersonalEmail = visibleProfileEmail(employee.personalEmail, {
    isViewingSelf,
    canViewSensitivePersonalInfo: permissions.canViewSensitivePersonalInfo,
  });

  // Only query sensitive personal info if authorized
  const sensitivePersonalInfo = canViewSensitivePersonalInfo
    ? await db
        .select({
          sin: employees.sin,
          ssn: employees.ssn,
        })
        .from(employees)
        .where(eq(employees.id, employeeId))
        .limit(1)
        .then((rows) => rows[0] || { sin: null, ssn: null })
    : { sin: null, ssn: null };

  const terminationDetails = canViewTermDetails
    ? await db
        .select({
          roeCode: employees.roeCode,
          terminationType: employees.terminationType,
        })
        .from(employees)
        .where(eq(employees.id, employeeId))
        .limit(1)
        .then((rows) => rows[0] || { roeCode: null, terminationType: null })
    : { roeCode: null, terminationType: null };

  const fxRates = canViewCompensation ? await getLatestFxRates() : new Map();

  const compensationTableRows = canViewCompensation
    ? await db
        .select({
          id: employeeCompensationTableRows.id,
          tableAlias: employeeCompensationTableRows.tableAlias,
          rowData: employeeCompensationTableRows.rowData,
        })
        .from(employeeCompensationTableRows)
        .where(eq(employeeCompensationTableRows.employeeId, employeeId))
        .orderBy(employeeCompensationTableRows.tableAlias)
    : [];

  const [compHistory, bonuses, equity] = canViewCompensation
    ? await Promise.all([
        db.select().from(compensationHistory).where(eq(compensationHistory.employeeId, employeeId)).orderBy(desc(compensationHistory.effectiveDate)),
        db.select().from(bonusDetails).where(eq(bonusDetails.employeeId, employeeId)).orderBy(desc(bonusDetails.effectiveDate)),
        db.select().from(equityGrants).where(eq(equityGrants.employeeId, employeeId)).orderBy(desc(equityGrants.grantDate)),
      ])
    : [[], [], []];

  let viewerAccessLevel = isViewingSelf ? employee.accessLevel : null;
  if (!viewerAccessLevel && session.user.employeeId) {
    const [viewer] = await db
      .select({ accessLevel: employees.accessLevel })
      .from(employees)
      .where(eq(employees.id, session.user.employeeId))
      .limit(1);
    viewerAccessLevel = viewer?.accessLevel ?? null;
  }

  const canViewLedger = canViewTimeOffLedger({
    isViewingSelf,
    isManager,
    canManageUsers: permissions.canManageUsers,
    accessLevel: viewerAccessLevel,
  });
  const canReviewChanges = canReviewProfileChange({
    accessLevel: viewerAccessLevel ?? "employee",
    canManageUsers: permissions.canManageUsers,
  });
  const canSeeChangePayload = canSeeProfileChangePayload({
    isSelf: isViewingSelf,
    canReview: canReviewChanges,
  });

  const timeOffData = await db
    .select({
      balance: timeOffBalances,
      policy: timeOffPolicies,
    })
    .from(timeOffBalances)
    .leftJoin(timeOffPolicies, eq(timeOffBalances.policyId, timeOffPolicies.id))
    .where(eq(timeOffBalances.employeeId, employeeId));

  const balanceIds = timeOffData.map((item) => item.balance.id);
  const balanceAdjustments =
    canViewLedger && balanceIds.length
      ? await db
          .select({
            id: timeOffBalanceAdjustments.id,
            balanceId: timeOffBalanceAdjustments.balanceId,
            amount: timeOffBalanceAdjustments.amount,
            reason: timeOffBalanceAdjustments.reason,
            createdAt: timeOffBalanceAdjustments.createdAt,
          })
          .from(timeOffBalanceAdjustments)
          .where(inArray(timeOffBalanceAdjustments.balanceId, balanceIds))
          .orderBy(desc(timeOffBalanceAdjustments.createdAt))
      : [];

  const requests = await db
    .select()
    .from(timeOffRequests)
    .where(eq(timeOffRequests.employeeId, employeeId))
    .orderBy(desc(timeOffRequests.createdAt))
    .limit(10);

  const contacts = await db
    .select()
    .from(emergencyContacts)
    .where(eq(emergencyContacts.employeeId, employeeId));

  const profileChanges =
    isViewingSelf || canReviewChanges
      ? await db
          .select()
          .from(profileChangeRequests)
          .where(eq(profileChangeRequests.employeeId, employeeId))
          .orderBy(desc(profileChangeRequests.createdAt))
      : [];
  const pendingSelfServiceGroups = profileChanges
    .filter(
      (row): row is typeof row & { fieldGroup: ProfileChangeGroup } =>
        row.status === "pending" && isProfileChangeGroup(row.fieldGroup)
    )
    .map((row) => row.fieldGroup);

  const tasks = (
    await db
      .select()
      .from(employeeTasks)
      .where(eq(employeeTasks.employeeId, employeeId))
      .orderBy(employeeTasks.createdAt)
  )
    .filter((task) =>
      offboardingTaskVisibleOnProfile({
        offboardingKind: task.offboardingKind,
        canViewTerminationDetails: canViewTermDetails,
        isPeopleOps: isPeopleOps({
          accessLevel: viewerAccessLevel,
          canManageUsers: permissions.canManageUsers,
        }),
      })
    )
    .map((task) => ({
      id: task.id,
      displayTitle: offboardingTaskDisplayTitle({
        title: task.title,
        offboardingKind: task.offboardingKind,
        canViewTerminationDetails: canViewTermDetails,
      }),
      taskType: task.taskType,
      dueDate: task.dueDate,
      status: task.status,
    }));

  const statusHistoryRecords = canViewLedger
    ? (
        await db
          .select({
            id: employmentStatusHistory.id,
            effectiveDate: employmentStatusHistory.effectiveDate,
            status: employmentStatusHistory.status,
            changeType: employmentStatusHistory.changeType,
            comment: employmentStatusHistory.comment,
          })
          .from(employmentStatusHistory)
          .where(eq(employmentStatusHistory.employeeId, employeeId))
          .orderBy(desc(employmentStatusHistory.effectiveDate), desc(employmentStatusHistory.id))
      ).map((record) => redactTerminationDetails(record, canViewTermDetails))
    : [];

  const canViewDocs = canViewPrivateDocuments({
    isViewingSelf,
    canManageUsers: permissions.canManageUsers,
    accessLevel: viewerAccessLevel,
  });
  const timelineEvents = await getEmployeeTimeline({
    employeeId,
    canViewCompensation,
    canViewDocuments: canViewDocs,
    canViewStatusHistory: canViewLedger,
    canViewTerminationDetails: canViewTermDetails,
    canSeeProfileChangePayload: canSeeChangePayload,
  });
  const employeeDocs = canViewDocs
    ? await db
        .select()
        .from(documents)
        .where(eq(documents.employeeId, employeeId))
        .orderBy(desc(documents.createdAt))
    : [];
  const signatureByDocument = await latestRequestsByDocumentIds(
    employeeDocs.map((doc) => doc.id)
  );
  const canRequestSignature =
    isVsignConfigured() &&
    canManageAccessScopes({
      employeeId: actor.id,
      accessLevel: actor.accessLevel,
      canManageUsers: permissions.canManageUsers,
    }) &&
    isVendastaWorkEmail(actor.email);

  const educationRows = await db
    .select()
    .from(employeeEducation)
    .where(eq(employeeEducation.employeeId, employeeId))
    .orderBy(desc(employeeEducation.endDate));

  const canSeeVisaNumbers = canViewImmigrationNumbers({
    isViewingSelf,
    canViewSensitivePersonalInfo,
  });
  const visaPublicFields = {
    id: employeeVisas.id,
    visaType: employeeVisas.visaType,
    country: employeeVisas.country,
    status: employeeVisas.status,
    issuedDate: employeeVisas.issuedDate,
    expiryDate: employeeVisas.expiryDate,
  };
  const visaRows = canSeeVisaNumbers
    ? await db
        .select({
          ...visaPublicFields,
          documentNumber: employeeVisas.documentNumber,
        })
        .from(employeeVisas)
        .where(eq(employeeVisas.employeeId, employeeId))
        .orderBy(desc(employeeVisas.expiryDate))
    : (
        await db
          .select(visaPublicFields)
          .from(employeeVisas)
          .where(eq(employeeVisas.employeeId, employeeId))
          .orderBy(desc(employeeVisas.expiryDate))
      ).map((row) => redactVisaDocumentNumber({ ...row, documentNumber: null }, false));

  const eeoInfo = canSeeEeo
    ? await db
        .select({
          ethnicity: employees.ethnicity,
          eeoJobCategory: employees.eeoJobCategory,
        })
        .from(employees)
        .where(eq(employees.id, employeeId))
        .limit(1)
        .then((rows) => rows[0] || { ethnicity: null, eeoJobCategory: null })
    : { ethnicity: null, eeoJobCategory: null };

  const assetRows = await db
    .select()
    .from(employeeAssets)
    .where(eq(employeeAssets.employeeId, employeeId))
    .orderBy(desc(employeeAssets.assignedDate));

  const dependentRows = canSeeDependents
    ? await db
        .select({
          id: employeeDependents.id,
          firstName: employeeDependents.firstName,
          lastName: employeeDependents.lastName,
          relationship: employeeDependents.relationship,
          birthDate: employeeDependents.birthDate,
        })
        .from(employeeDependents)
        .where(eq(employeeDependents.employeeId, employeeId))
        .orderBy(employeeDependents.lastName)
    : [];

  const employeeTeamsList = await db
    .select({ team: teams })
    .from(employeeTeams)
    .leftJoin(teams, eq(employeeTeams.teamId, teams.id))
    .where(eq(employeeTeams.employeeId, employeeId));

  const displayName = employee.preferredName
    ? `${employee.preferredName} ${employee.lastName}`
    : `${employee.firstName} ${employee.lastName}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{displayName}</h1>
          <p className="text-muted-foreground">{employee.jobTitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge>{formatEmploymentStatus(employee.employmentStatus)}</Badge>
          {permissions.canManageUsers && employee.employmentStatus !== "terminated" && (
            <Link href={`/people/${employee.id}/terminate`}>
              <Button variant="destructive" size="sm">Terminate</Button>
            </Link>
          )}
          {permissions.canManageUsers && employee.employmentStatus === "terminated" && (
            <Link href={`/people/${employee.id}/rehire`}>
              <Button size="sm">Rehire</Button>
            </Link>
          )}
        </div>
      </div>

      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2 md:grid-cols-4">
            <div>
              <p className="text-muted-foreground">Employee #</p>
              <p className="font-medium">{employee.employeeNumber}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Department</p>
              <p className="font-medium">{dept[0]?.name || "—"}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Location</p>
              <p className="font-medium">{loc[0]?.name || "—"}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Manager</p>
              {manager[0] ? (
                <Link
                  href={`/people/${manager[0].id}`}
                  className="font-medium text-primary hover:underline"
                >
                  {manager[0].firstName} {manager[0].lastName}
                </Link>
              ) : (
                <p className="font-medium">—</p>
              )}
            </div>
            <div>
              <p className="text-muted-foreground">Direct Reports</p>
              <p className="font-medium">{downline.directReports}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Total Downline</p>
              <p className="font-medium">{downline.totalDownline}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Hire Date</p>
              <p className="font-medium">{formatDate(employee.hireDate)}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Tenure</p>
              <p className="font-medium">{calculateTenure(employee.hireDate)}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Email</p>
              {displayEmail ? (
              <a
                href={`mailto:${displayEmail}`}
                className="font-medium text-primary hover:underline truncate block"
              >
                {displayEmail}
              </a>
              ) : (
                <p className="font-medium">—</p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue={tab || "personal"} className="w-full">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="personal">Personal</TabsTrigger>
          <TabsTrigger value="timeline">Timeline</TabsTrigger>
          <TabsTrigger value="job">Job</TabsTrigger>
          {canViewCompensation && (
            <TabsTrigger value="compensation">Compensation</TabsTrigger>
          )}
          <TabsTrigger value="time-off">Time Off</TabsTrigger>
          <TabsTrigger value="documents">Documents</TabsTrigger>
          <TabsTrigger value="training">Training</TabsTrigger>
          <TabsTrigger value="benefits">Benefits</TabsTrigger>
          <TabsTrigger value="assets">Assets</TabsTrigger>
          <TabsTrigger value="emergency">Emergency</TabsTrigger>
          <TabsTrigger value="tasks">Onboarding/Offboarding</TabsTrigger>
        </TabsList>

        <TabsContent value="personal" className="space-y-4 overflow-x-clip">
          {canReviewChanges ? (
            <ProfileChangeReviewPanel
              requests={profileChanges
                .filter((row) => row.status === "pending")
                .map((row) => ({
                  id: row.id,
                  fieldGroup: row.fieldGroup,
                  payload: row.payload,
                  previousValues: row.previousValues,
                }))}
            />
          ) : null}
          {canSelfService ? (
            <SelfServiceChangeForm
              employeeId={employee.id}
              pendingGroups={pendingSelfServiceGroups}
              values={{
                preferredName: employee.preferredName || "",
                pronouns: employee.pronouns || "",
                workPhone: employee.workPhone || "",
                extension: employee.extension || "",
                mobilePhone: employee.mobilePhone || "",
                homePhone: employee.homePhone || "",
                addressStreet1: employee.addressStreet1 || "",
                addressStreet2: employee.addressStreet2 || "",
                addressCity: employee.addressCity || "",
                addressProvince: employee.addressProvince || "",
                addressPostalCode: employee.addressPostalCode || "",
                addressCountry: employee.addressCountry || "",
                contacts: contacts.map((contact) => ({
                  name: contact.name || "",
                  relationship: contact.relationship || "",
                  phone: contact.phone || "",
                  alternatePhone: contact.alternatePhone || "",
                  email: contact.email || "",
                  isPrimary: Boolean(contact.isPrimary),
                })),
              }}
            />
          ) : null}
          <Card>
            <CardHeader>
              <CardTitle>Basic Information</CardTitle>
            </CardHeader>
            <CardContent className="grid md:grid-cols-2 gap-4">
              <InlineProfileField
                employeeId={employee.id}
                field="firstName"
                label="First Name"
                value={employee.firstName}
                canEdit={canHrEditProfile}
              />
              <InlineProfileField
                employeeId={employee.id}
                field="lastName"
                label="Last Name"
                value={employee.lastName}
                canEdit={canHrEditProfile}
              />
              <InfoField label="Middle Name" value={employee.middleName} />
              <InlineProfileField
                employeeId={employee.id}
                field="preferredName"
                label="Preferred Name"
                value={employee.preferredName}
                canEdit={canHrEditProfile}
              />
              <InlineProfileField
                employeeId={employee.id}
                field="pronouns"
                label="Pronouns"
                value={employee.pronouns}
                canEdit={canHrEditProfile}
              />
              <InfoField label="Birth Date" value={formatDate(employee.birthDate)} />
              <InfoField label="Gender" value={employee.gender} />
              <InfoField label="Marital Status" value={employee.maritalStatus} />
              <InfoField label="Nationality" value={employee.nationality} />
              <InfoField label="Citizenship" value={employee.citizenship} />
              {canViewSensitivePersonalInfo && <InfoField label="SIN" value={sensitivePersonalInfo.sin} />}
              {canViewSensitivePersonalInfo && <InfoField label="SSN" value={sensitivePersonalInfo.ssn} />}
              {canSeeEeo && <InfoField label="Ethnicity" value={eeoInfo.ethnicity} />}
              {canSeeEeo && <InfoField label="EEO job category" value={eeoInfo.eeoJobCategory} />}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Address</CardTitle>
            </CardHeader>
            <CardContent className="grid md:grid-cols-2 gap-4">
              <InfoField label="Street 1" value={employee.addressStreet1} />
              <InfoField label="Street 2" value={employee.addressStreet2} />
              <InfoField label="City" value={employee.addressCity} />
              <InfoField label="Province/State" value={employee.addressProvince} />
              <InfoField label="Postal Code" value={employee.addressPostalCode} />
              <InfoField label="Country" value={employee.addressCountry} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Contact</CardTitle>
            </CardHeader>
            <CardContent className="grid md:grid-cols-2 gap-4">
              <InlineProfileField
                employeeId={employee.id}
                field="workPhone"
                label="Work Phone"
                value={employee.workPhone}
                canEdit={canHrEditProfile}
              />
              <InlineProfileField
                employeeId={employee.id}
                field="extension"
                label="Extension"
                value={employee.extension}
                canEdit={canHrEditProfile}
              />
              <InlineProfileField
                employeeId={employee.id}
                field="mobilePhone"
                label="Mobile Phone"
                value={employee.mobilePhone}
                canEdit={canHrEditProfile}
              />
              <InfoField label="Home Phone" value={employee.homePhone} />
              <InfoField label="Personal Email" value={displayPersonalEmail} />
              <InlineProfileField
                employeeId={employee.id}
                field="linkedInUrl"
                label="LinkedIn"
                value={employee.linkedInUrl}
                canEdit={canEditEmployee}
              />
              <InfoField label="Twitter" value={employee.twitterUrl} />
              <InlineProfileField
                employeeId={employee.id}
                field="githubUrl"
                label="GitHub"
                value={employee.githubUrl}
                canEdit={canEditEmployee}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Education</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {educationRows.length === 0 ? (
                <p className="text-sm text-muted-foreground">No education records</p>
              ) : (
                educationRows.map((row) => (
                  <div key={row.id} className="border rounded-lg p-3 text-sm space-y-1">
                    <p className="font-medium">{row.institution}</p>
                    <p className="text-muted-foreground">
                      {[row.degree, row.fieldOfStudy].filter(Boolean).join(" · ") || "—"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {row.startDate || "—"} – {row.endDate || "present"}
                    </p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Visa / Work Authorization</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {visaRows.length === 0 ? (
                <p className="text-sm text-muted-foreground">No visa records</p>
              ) : (
                visaRows.map((row) => (
                  <div key={row.id} className="border rounded-lg p-3 text-sm grid md:grid-cols-2 gap-2">
                    <InfoField label="Type" value={row.visaType} />
                    <InfoField label="Country" value={row.country} />
                    {canSeeVisaNumbers && (
                      <InfoField label="Document #" value={row.documentNumber} />
                    )}
                    <InfoField label="Status" value={row.status} />
                    <InfoField label="Issued" value={formatDate(row.issuedDate)} />
                    <InfoField label="Expires" value={formatDate(row.expiryDate)} />
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <CustomFieldsDisplay
                section="personal"
                entityId={employee.id}
                canEdit={canEditEmployee}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="timeline" className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Hire, job, status, compensation (when you can see pay), documents, tasks, and
            signatures in one dated feed. Job, status, and pay changes are added as new
            rows — history is never overwritten.
          </p>
          <ProfileTimeline events={timelineEvents} />
        </TabsContent>

        <TabsContent value="job" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Current Job Information</CardTitle>
            </CardHeader>
            <CardContent className="grid md:grid-cols-2 gap-4">
              <InfoField label="Job Title" value={employee.jobTitle} />
              <InfoField label="Department" value={dept[0]?.name} />
              <InfoField label="Division" value={div[0]?.name} />
              <InfoField label="Location" value={loc[0]?.name} />
              <InfoField label="Job Family" value={family[0]?.name} />
              <InfoField
                label="Standard hours / week"
                value={employee.standardHoursPerWeek}
              />
              <InfoField
                label="Time tracking"
                value={
                  employee.timeTrackingEnabled == null
                    ? null
                    : employee.timeTrackingEnabled
                      ? "Enabled"
                      : "Disabled"
                }
              />
              <InfoField label="Job Level" value={level[0]?.code} />
              <InfoField label="Employment Status" value={formatEmploymentStatus(employee.employmentStatus)} />
              <InfoField label="Hire Date" value={formatDate(employee.hireDate)} />
              {employee.originalHireDate && employee.originalHireDate !== employee.hireDate && (
                <InfoField label="Original Hire Date" value={formatDate(employee.originalHireDate)} />
              )}
              {employee.terminationDate && (
                <InfoField
                  label="Termination Date"
                  value={formatDate(employee.terminationDate)}
                />
              )}
              {canViewTermDetails && terminationDetails.roeCode && (
                <InfoField label="Canadian ROE code" value={terminationDetails.roeCode} />
              )}
              {canViewTermDetails && terminationDetails.terminationType && (
                <InfoField label="Termination type" value={terminationDetails.terminationType} />
              )}
            </CardContent>
          </Card>

          {employeeTeamsList.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Teams</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {employeeTeamsList.map((t) => (
                    <Badge key={t.team?.id} variant="secondary">
                      {t.team?.name}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {statusHistoryRecords.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Employment Status History</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {statusHistoryRecords.map((record) => (
                    <div key={record.id} className="border-l-2 border-primary pl-4">
                      <p className="text-sm text-muted-foreground">
                        {formatDate(record.effectiveDate)}
                      </p>
                      <p className="font-medium">{formatEmploymentStatus(record.status)}</p>
                      {record.changeType && (
                        <p className="text-xs text-muted-foreground capitalize">
                          {record.changeType.replace("_", " ")}
                        </p>
                      )}
                      {record.comment && (
                        <p className="text-sm text-muted-foreground">{record.comment}</p>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {jobHistoryRecords.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Job History</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {jobHistoryRecords.map((record) => (
                    <div key={record.id} className="border-l-2 border-primary pl-4">
                      <p className="text-sm text-muted-foreground">
                        {formatDate(record.effectiveDate)}
                      </p>
                      <p className="font-medium">{record.jobTitle}</p>
                      {record.comment && (
                        <p className="text-sm text-muted-foreground">{record.comment}</p>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardContent>
              <CustomFieldsDisplay
                section="job"
                entityId={employee.id}
                canEdit={canEditEmployee}
              />
            </CardContent>
          </Card>

          {canEditEmployee && (
            <JobInfoEditForm
              employeeId={employee.id}
              canEdit={canEditEmployee}
              currentData={{
                jobTitle: employee.jobTitle || undefined,
                departmentId: employee.departmentId || undefined,
                divisionId: employee.divisionId || undefined,
                locationId: employee.locationId || undefined,
                managerId: employee.managerId || undefined,
                employmentStatus: employee.employmentStatus,
                jobFamilyId: employee.jobFamilyId || undefined,
                jobLevelId: employee.jobLevelId || undefined,
              }}
            />
          )}
          {permissions.canManageUsers && (
            <>
              <EmploymentStatusForm
                employeeId={employee.id}
                currentStatus={employee.employmentStatus}
              />
              {employee.employmentStatus !== "terminated" && (
                <PromotionForm
                  employeeId={employee.id}
                  currentTitle={employee.jobTitle}
                />
              )}
            </>
          )}
        </TabsContent>

        {canViewCompensation && (
          <TabsContent value="compensation" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Pay settings</CardTitle>
              </CardHeader>
              <CardContent className="grid md:grid-cols-2 gap-4">
                <InfoField label="Pay group" value={employee.payGroup} />
                <InfoField
                  label="FLSA exempt"
                  value={
                    employee.flsaExempt == null
                      ? null
                      : employee.flsaExempt
                        ? "Exempt"
                        : "Non-exempt"
                  }
                />
              </CardContent>
            </Card>
            {compHistory.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Compensation History</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {compHistory.map((record) => (
                      <div key={record.id} className="border-l-2 border-primary pl-4">
                        <p className="text-sm text-muted-foreground">
                          {formatDate(record.effectiveDate)}
                        </p>
                        <p className="font-medium">
                          <PayAmount
                            amount={record.payRate}
                            currency={record.currency || "CAD"}
                            visible={canViewCompensation}
                            rates={fxRates}
                            suffix={record.payType}
                          />
                        </p>
                        {record.changeReason && (
                          <p className="text-sm text-muted-foreground">
                            {record.changeReason}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {bonuses.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Bonus Details</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {bonuses.map((record) => (
                      <div key={record.id} className="border-l-2 border-primary pl-4">
                        <p className="text-sm text-muted-foreground">
                          {formatDate(record.effectiveDate)}
                        </p>
                        <p className="font-medium">
                          {record.bonusType}:{" "}
                          <PayAmount
                            amount={record.eligibleAmount}
                            currency={record.currency || "CAD"}
                            visible={canViewCompensation}
                            rates={fxRates}
                          />
                        </p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {equity.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Equity Grants</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {equity.map((record) => (
                      <div key={record.id} className="border-l-2 border-primary pl-4">
                        <p className="text-sm text-muted-foreground">
                          {formatDate(record.grantDate)}
                        </p>
                        <p className="font-medium">
                          {record.grantType}: {record.sharesGranted} shares
                        </p>
                        {record.vestingSchedule && (
                          <p className="text-sm text-muted-foreground">
                            Vesting: {record.vestingSchedule}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {compensationTableRows.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Bamboo compensation tables</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {compensationTableRows.map((row) => (
                    <div key={row.id} className="border rounded-lg p-3 space-y-2">
                      <p className="text-sm font-medium">
                        {compensationTableLabel(row.tableAlias)}
                      </p>
                      <div className="grid md:grid-cols-2 gap-2 text-sm">
                        {Object.entries(row.rowData ?? {})
                          .filter(([key]) =>
                            isVisibleCompensationTableField(key)
                          )
                          .map(([key, value]) => {
                            if (
                              isCompensationTableMoneyField(key) &&
                              value != null &&
                              value !== "" &&
                              typeof value !== "object"
                            ) {
                              return (
                                <div key={key}>
                                  <p className="text-sm text-muted-foreground">{key}</p>
                                  <p className="font-medium">
                                    <PayAmount
                                      amount={value as string | number}
                                      currency={compensationTableFieldCurrency(
                                        row.rowData ?? {},
                                        value
                                      )}
                                      visible={canViewCompensation}
                                      rates={fxRates}
                                      formatted={String(value)}
                                    />
                                  </p>
                                </div>
                              );
                            }
                            return (
                              <InfoField
                                key={key}
                                label={key}
                                value={
                                  value == null || value === ""
                                    ? null
                                    : typeof value === "object"
                                      ? JSON.stringify(value)
                                      : String(value)
                                }
                              />
                            );
                          })}
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            <FxRatesFootnote rates={fxRates} />

            <CompensationEditForm
              employeeId={employee.id}
              canEdit={canEditCompensation}
            />
          </TabsContent>
        )}

        <TabsContent value="time-off" className="space-y-4 overflow-x-clip">
          {isViewingSelf ? (
            <TimeOffRequestForm
              embedded
              employeeId={employee.id}
              balances={timeOffData.map((item) => ({
                id: item.balance.id,
                balance: item.balance.balance,
                policyId: item.balance.policyId,
                policyName: item.policy?.name ?? null,
                policyType: item.policy?.policyType ?? null,
              }))}
            />
          ) : null}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {timeOffData.map((item) => (
              <Card key={item.balance.id}>
                <CardHeader>
                  <CardTitle className="text-base">{item.policy?.name}</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold">
                    {parseFloat(item.balance.balance).toFixed(1)} days
                  </div>
                  <p className="text-sm text-muted-foreground mt-2">
                    {item.policy?.policyType}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>

          {balanceAdjustments.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Balance History</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {balanceAdjustments.map((row) => {
                    const policyName =
                      timeOffData.find((item) => item.balance.id === row.balanceId)?.policy?.name ||
                      "Time off";
                    const amount = parseFloat(row.amount);
                    return (
                      <div key={row.id} className="flex items-center justify-between border-b pb-2 last:border-0">
                        <div>
                          <p className="font-medium">{policyName}</p>
                          <p className="text-sm text-muted-foreground">
                            {row.reason} · {formatDate(row.createdAt)}
                          </p>
                        </div>
                        <span className={amount < 0 ? "text-destructive" : "text-emerald-700"}>
                          {amount > 0 ? "+" : ""}
                          {amount.toFixed(1)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {requests.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Recent Time Off Requests</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {requests.map((request) => (
                    <div key={request.id} className="flex items-center justify-between border-b pb-2">
                      <div>
                        <p className="font-medium">
                          {formatDate(request.startDate)} - {formatDate(request.endDate)}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {request.daysRequested} days
                        </p>
                        {request.notes && (
                          <p className="text-sm text-muted-foreground">{request.notes}</p>
                        )}
                      </div>
                      <Badge
                        variant={
                          request.status === "approved"
                            ? "default"
                            : request.status === "pending"
                              ? "secondary"
                              : "destructive"
                        }
                      >
                        {request.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="emergency" className="space-y-4 overflow-x-clip">
          {isViewingSelf ? (
            <p className="text-sm text-muted-foreground">
              Update emergency contacts from the Personal tab. People Ops reviews the request
              before it replaces the contacts on file.
            </p>
          ) : null}
          <Card>
            <CardHeader>
              <CardTitle>Emergency Contacts</CardTitle>
            </CardHeader>
            <CardContent>
              {contacts.length > 0 ? (
                <div className="space-y-4">
                  {contacts.map((contact) => (
                    <div key={contact.id} className="border-b pb-4 last:border-0">
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="font-medium">{contact.name}</p>
                          <p className="text-sm text-muted-foreground">
                            {contact.relationship}
                          </p>
                        </div>
                        {contact.isPrimary && (
                          <Badge variant="secondary">Primary</Badge>
                        )}
                      </div>
                      <div className="mt-2 space-y-1 text-sm">
                        <p>Phone: {contact.phone}</p>
                        {contact.alternatePhone && (
                          <p>Alt Phone: {contact.alternatePhone}</p>
                        )}
                        {contact.email && <p>Email: {contact.email}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-muted-foreground">No emergency contacts on file</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="tasks" className="space-y-4">
          {tasks.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>Tasks</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {tasks.map((task) => (
                    <div key={task.id} className="flex items-center justify-between border-b pb-2">
                      <div>
                        <p className="font-medium">{task.displayTitle}</p>
                        <p className="text-sm text-muted-foreground">
                          {task.taskType} • Due: {formatDate(task.dueDate)}
                        </p>
                      </div>
                      <Badge
                        variant={
                          task.status === "completed"
                            ? "default"
                            : task.status === "in_progress"
                              ? "secondary"
                              : "outline"
                        }
                      >
                        {task.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="pt-6">
                <p className="text-muted-foreground text-center">No tasks assigned</p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="documents" className="space-y-4">
          <ProfileDocuments
            employeeId={employeeId}
            documents={employeeDocs.map((doc) => ({
              id: doc.id,
              title: doc.title,
              category: doc.category,
              status: doc.status,
              signedAt: doc.signedAt ? doc.signedAt.toISOString() : null,
              createdAt: doc.createdAt.toISOString(),
              body: canViewIssuedLetterBody({
                isRecipient: isViewingSelf,
                containsCompensation: Boolean(doc.containsCompensation),
                canViewCompensation: permissions.canViewCompensation === true,
              })
                ? doc.body
                : null,
              fileUrl: doc.fileUrl,
              bambooId: doc.bambooId,
              signatureRequest: signatureByDocument.get(doc.id)
                ? {
                    id: signatureByDocument.get(doc.id)!.id,
                    status: signatureByDocument.get(doc.id)!.status,
                    signerEmail: visibleProfileEmail(
                      signatureByDocument.get(doc.id)!.signerEmail,
                      {
                        isViewingSelf,
                        canViewSensitivePersonalInfo:
                          permissions.canViewSensitivePersonalInfo === true,
                      }
                    ),
                    senderEmail: visibleProfileEmail(
                      signatureByDocument.get(doc.id)!.senderEmail,
                      {
                        isViewingSelf,
                        canViewSensitivePersonalInfo:
                          permissions.canViewSensitivePersonalInfo === true,
                      }
                    ),
                  }
                : null,
            }))}
            canUpload={canViewCompensation}
            canRequestSignature={canRequestSignature}
          />
        </TabsContent>

        <TabsContent value="training" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Training & Certifications</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">Training records coming soon. Will track required training, certifications, and completion dates.</p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="benefits" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Benefits</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">Benefits enrollment coming soon. Will include policy numbers and member IDs.</p>
            </CardContent>
          </Card>
          {canSeeDependents && (
            <Card>
              <CardHeader>
                <CardTitle>Dependents</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {dependentRows.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No dependents on file</p>
                ) : (
                  dependentRows.map((row) => (
                    <div
                      key={row.id}
                      className="border rounded-lg p-3 text-sm grid md:grid-cols-2 gap-2"
                    >
                      <InfoField
                        label="Name"
                        value={[row.firstName, row.lastName].filter(Boolean).join(" ")}
                      />
                      <InfoField label="Relationship" value={row.relationship} />
                      <InfoField label="Birth date" value={formatDate(row.birthDate)} />
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="assets" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Assets & Equipment</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {assetRows.length === 0 ? (
                <p className="text-sm text-muted-foreground">No assigned assets</p>
              ) : (
                assetRows.map((row) => (
                  <div
                    key={row.id}
                    className="border rounded-lg p-3 text-sm grid md:grid-cols-2 gap-2"
                  >
                    <InfoField label="Name" value={row.name} />
                    <InfoField label="Category" value={row.category} />
                    <InfoField label="Serial" value={row.serialNumber} />
                    <InfoField label="Assigned" value={formatDate(row.assignedDate)} />
                    <InfoField label="Notes" value={row.notes} />
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function InfoField({ label, value }: { label: string; value: any }) {
  return (
    <div>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="font-medium">{value || "—"}</p>
    </div>
  );
}
