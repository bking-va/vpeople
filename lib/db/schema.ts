import { relations } from "drizzle-orm";
import {
  pgTable,
  text,
  timestamp,
  boolean,
  integer,
  date,
  decimal,
  jsonb,
  primaryKey,
  pgEnum,
  serial,
  index,
  uniqueIndex,
  uuid,
  varchar,
  time,
} from "drizzle-orm/pg-core";

export const userRoleEnum = pgEnum("user_role", [
  "employee",
  "manager",
  "admin",
]);

export const accessLevelEnum = pgEnum("access_level", [
  "employee",
  "manager",
  "regional_view",
  "global_view",
  "full_admin",
]);

export const employmentStatusEnum = pgEnum("employment_status", [
  "full_time",
  "part_time",
  "contractor",
  "on_leave",
  "terminated",
]);

export const timeOffRequestStatusEnum = pgEnum("time_off_request_status", [
  "pending",
  "approved",
  "denied",
  "cancelled",
]);

export const taskStatusEnum = pgEnum("task_status", [
  "pending",
  "in_progress",
  "completed",
  "cancelled",
]);

export const checklistTrackEnum = pgEnum("checklist_track", [
  "people_ops",
  "operations",
  "it",
  "new_hire",
]);

export const offboardingKindEnum = pgEnum("offboarding_kind", [
  "voluntary",
  "involuntary",
  "other",
]);

export const genderEnum = pgEnum("gender", [
  "male",
  "female",
  "non_binary",
  "prefer_not_to_say",
  "other",
]);

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  name: text("name"),
  email: text("email").unique().notNull(),
  emailVerified: timestamp("email_verified", { mode: "date" }),
  image: text("image"),
  role: userRoleEnum("role").default("employee").notNull(),
  employeeId: integer("employee_id"),
});

export const sessions = pgTable("sessions", {
  sessionToken: text("session_token").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { mode: "date" }).notNull(),
});

export const accounts = pgTable(
  "accounts",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (account) => ({
    compoundKey: primaryKey({
      columns: [account.provider, account.providerAccountId],
    }),
  })
);

export const verificationTokens = pgTable(
  "verification_tokens",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: timestamp("expires", { mode: "date" }).notNull(),
  },
  (vt) => ({
    compoundKey: primaryKey({ columns: [vt.identifier, vt.token] }),
  })
);

export const locations = pgTable("locations", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  address: text("address"),
  city: text("city"),
  province: text("province"),
  country: text("country").notNull(),
  postalCode: text("postal_code"),
  timezone: text("timezone"),
  isHeadquarters: boolean("is_headquarters").default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const departments = pgTable("departments", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const divisions = pgTable("divisions", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const jobTitles = pgTable("job_titles", {
  id: serial("id").primaryKey(),
  title: text("title").notNull().unique(),
  description: text("description"),
  department: text("department"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const teams = pgTable("teams", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const jobFamilies = pgTable("job_families", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  description: text("description"),
});

export const jobLevels = pgTable("job_levels", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
});

export const seats = pgTable("seats", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  accountabilities: jsonb("accountabilities").$type<string[]>(),
  parentSeatId: integer("parent_seat_id"),
  assignedEmployeeId: integer("assigned_employee_id"),
  isOpen: boolean("is_open").default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const seatsRelations = relations(seats, ({ one }) => ({
  parentSeat: one(seats, {
    fields: [seats.parentSeatId],
    references: [seats.id],
    relationName: "seatHierarchy",
  }),
  assignedEmployee: one(employees, {
    fields: [seats.assignedEmployeeId],
    references: [employees.id],
  }),
}));

export const employees = pgTable("employees", {
  id: serial("id").primaryKey(),
  employeeNumber: text("employee_number").unique(),
  bambooId: text("bamboo_id").unique(),
  userId: text("user_id").references(() => users.id),
  vendastaSub: text("vendasta_sub").unique(),
  firstName: text("first_name").notNull(),
  middleName: text("middle_name"),
  lastName: text("last_name").notNull(),
  preferredName: text("preferred_name"),
  pronouns: text("pronouns"),
  email: text("email").notNull().unique(),
  workPhone: text("work_phone"),
  extension: text("extension"),
  mobilePhone: text("mobile_phone"),
  homePhone: text("home_phone"),
  personalEmail: text("personal_email"),
  birthDate: date("birth_date"),
  gender: genderEnum("gender"),
  sin: text("sin"),
  ssn: text("ssn"),
  maritalStatus: text("marital_status"),
  nationality: text("nationality"),
  citizenship: text("citizenship"),
  addressStreet1: text("address_street1"),
  addressStreet2: text("address_street2"),
  addressCity: text("address_city"),
  addressProvince: text("address_province"),
  addressPostalCode: text("address_postal_code"),
  addressCountry: text("address_country"),
  linkedInUrl: text("linkedin_url"),
  twitterUrl: text("twitter_url"),
  ethnicity: text("ethnicity"),
  eeoJobCategory: text("eeo_job_category"),
  payGroup: text("pay_group"),
  flsaExempt: boolean("flsa_exempt"),
  standardHoursPerWeek: decimal("standard_hours_per_week", {
    precision: 5,
    scale: 2,
  }),
  timeTrackingEnabled: boolean("time_tracking_enabled"),
  githubUrl: text("github_url"),
  jobTitle: text("job_title"),
  departmentId: integer("department_id").references(() => departments.id),
  divisionId: integer("division_id").references(() => divisions.id),
  locationId: integer("location_id").references(() => locations.id),
  employeeGroupId: integer("employee_group_id").references(
    () => employeeGroups.id
  ),
  managerId: integer("manager_id"),
  pendingSupervisorBambooId: text("pending_supervisor_bamboo_id"),
  hireDate: date("hire_date"),
  originalHireDate: date("original_hire_date"),
  terminationDate: date("termination_date"),
  terminationReasonId: integer("termination_reason_id").references(
    () => terminationReasons.id
  ),
  terminationType: text("termination_type"),
  roeCode: text("roe_code"),
  employmentStatus: employmentStatusEnum("employment_status")
    .default("full_time")
    .notNull(),
  jobFamilyId: integer("job_family_id").references(() => jobFamilies.id),
  jobLevelId: integer("job_level_id").references(() => jobLevels.id),
  accessLevel: accessLevelEnum("access_level").default("employee").notNull(),
  apiKeyHash: text("api_key_hash").unique(),
  apiKeyCreatedAt: timestamp("api_key_created_at"),
  apiKeyLastUsedAt: timestamp("api_key_last_used_at"),
  photoUrl: text("photo_url"),
  dietaryRestrictions: text("dietary_restrictions"),
  tshirtSize: text("tshirt_size"),
  calendarToken: text("calendar_token"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const employeesRelations = relations(employees, ({ one, many }) => ({
  user: one(users, {
    fields: [employees.userId],
    references: [users.id],
  }),
  manager: one(employees, {
    fields: [employees.managerId],
    references: [employees.id],
    relationName: "managerEmployee",
  }),
  directReports: many(employees, {
    relationName: "managerEmployee",
  }),
  department: one(departments, {
    fields: [employees.departmentId],
    references: [departments.id],
  }),
  division: one(divisions, {
    fields: [employees.divisionId],
    references: [divisions.id],
  }),
  location: one(locations, {
    fields: [employees.locationId],
    references: [locations.id],
  }),
  jobFamily: one(jobFamilies, {
    fields: [employees.jobFamilyId],
    references: [jobFamilies.id],
  }),
  jobLevel: one(jobLevels, {
    fields: [employees.jobLevelId],
    references: [jobLevels.id],
  }),
  employeeTeams: many(employeeTeams),
  jobHistory: many(jobHistory),
  employmentStatusHistory: many(employmentStatusHistory),
  compensationHistory: many(compensationHistory),
  bonusDetails: many(bonusDetails),
  equityGrants: many(equityGrants),
  timeOffBalances: many(timeOffBalances),
  timeOffRequests: many(timeOffRequests),
  emergencyContacts: many(emergencyContacts),
  notes: many(employeeNotes),
  onboardingTasks: many(employeeTasks, { relationName: "onboardingTasks" }),
  offboardingTasks: many(employeeTasks, { relationName: "offboardingTasks" }),
}));

export const employeeTeams = pgTable(
  "employee_teams",
  {
    employeeId: integer("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    teamId: integer("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.employeeId, table.teamId] }),
  })
);

export const jobHistory = pgTable("job_history", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => employees.id, { onDelete: "cascade" }),
  effectiveDate: date("effective_date").notNull(),
  jobTitle: text("job_title"),
  departmentId: integer("department_id").references(() => departments.id),
  divisionId: integer("division_id").references(() => divisions.id),
  locationId: integer("location_id").references(() => locations.id),
  managerId: integer("manager_id").references(() => employees.id),
  employmentStatus: employmentStatusEnum("employment_status"),
  comment: text("comment"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const employmentStatusHistory = pgTable("employment_status_history", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => employees.id, { onDelete: "cascade" }),
  effectiveDate: date("effective_date").notNull(),
  status: employmentStatusEnum("status").notNull(),
  changeType: text("change_type").default("status_change").notNull(),
  terminationReasonId: integer("termination_reason_id").references(
    () => terminationReasons.id
  ),
  recordedById: integer("recorded_by_id").references(() => employees.id),
  comment: text("comment"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const terminationReasons = pgTable("termination_reasons", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  roeCode: text("roe_code").notNull(),
  description: text("description"),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const compensationHistory = pgTable("compensation_history", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => employees.id, { onDelete: "cascade" }),
  effectiveDate: date("effective_date").notNull(),
  payRate: decimal("pay_rate", { precision: 12, scale: 2 }),
  payType: text("pay_type"),
  paySchedule: text("pay_schedule"),
  currency: text("currency").default("CAD"),
  changeReason: text("change_reason"),
  comment: text("comment"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const bonusDetails = pgTable("bonus_details", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => employees.id, { onDelete: "cascade" }),
  effectiveDate: date("effective_date").notNull(),
  bonusType: text("bonus_type"),
  eligibleAmount: decimal("eligible_amount", { precision: 12, scale: 2 }),
  currency: text("currency").default("CAD"),
  comment: text("comment"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const equityGrants = pgTable("equity_grants", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => employees.id, { onDelete: "cascade" }),
  grantType: text("grant_type").notNull(),
  grantDate: date("grant_date").notNull(),
  vestingStartDate: date("vesting_start_date"),
  sharesGranted: integer("shares_granted"),
  strikePrice: decimal("strike_price", { precision: 12, scale: 4 }),
  vestingSchedule: text("vesting_schedule"),
  vestingMonths: integer("vesting_months"),
  cliffMonths: integer("cliff_months"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const employeeGroups = pgTable("employee_groups", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const holidayCalendars = pgTable("holiday_calendars", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  country: text("country").notNull(),
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const timeOffPolicies = pgTable("time_off_policies", {
  id: serial("id").primaryKey(),
  bambooId: text("bamboo_id").unique(),
  name: text("name").notNull(),
  policyType: text("policy_type").notNull(),
  country: text("country"),
  employeeGroupId: integer("employee_group_id").references(
    () => employeeGroups.id
  ),
  waitingPeriodDays: integer("waiting_period_days"),
  holidayCalendarId: integer("holiday_calendar_id").references(
    () => holidayCalendars.id
  ),
  accrualRate: decimal("accrual_rate", { precision: 10, scale: 4 }),
  accrualPeriod: text("accrual_period"),
  maxCarryover: decimal("max_carryover", { precision: 10, scale: 2 }),
  maxBalance: decimal("max_balance", { precision: 10, scale: 2 }),
  requiresApproval: boolean("requires_approval").default(true),
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const timeOffPolicyAssignments = pgTable(
  "time_off_policy_assignments",
  {
    id: serial("id").primaryKey(),
    policyId: integer("policy_id")
      .notNull()
      .references(() => timeOffPolicies.id, { onDelete: "cascade" }),
    locationId: integer("location_id")
      .notNull()
      .references(() => locations.id, { onDelete: "cascade" }),
    employeeGroupId: integer("employee_group_id").references(
      () => employeeGroups.id,
      { onDelete: "set null" }
    ),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => ({
    uniquePolicyLocation: uniqueIndex("time_off_policy_assignments_unique").on(
      table.policyId,
      table.locationId
    ),
  })
);

export const timeOffBalances = pgTable("time_off_balances", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => employees.id, { onDelete: "cascade" }),
  policyId: integer("policy_id")
    .notNull()
    .references(() => timeOffPolicies.id, { onDelete: "cascade" }),
  balance: decimal("balance", { precision: 10, scale: 2 }).default("0").notNull(),
  sourceBalance: decimal("source_balance", { precision: 10, scale: 2 })
    .default("0")
    .notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const timeOffBalancesRelations = relations(
  timeOffBalances,
  ({ one }) => ({
    employee: one(employees, {
      fields: [timeOffBalances.employeeId],
      references: [employees.id],
    }),
    policy: one(timeOffPolicies, {
      fields: [timeOffBalances.policyId],
      references: [timeOffPolicies.id],
    }),
  })
);

export const timeOffRequests = pgTable("time_off_requests", {
  id: serial("id").primaryKey(),
  bambooId: text("bamboo_id").unique(),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => employees.id, { onDelete: "cascade" }),
  policyId: integer("policy_id")
    .notNull()
    .references(() => timeOffPolicies.id),
  workflowId: integer("workflow_id").references(() => approvalWorkflows.id),
  startDate: date("start_date").notNull(),
  endDate: date("end_date").notNull(),
  daysRequested: decimal("days_requested", { precision: 10, scale: 2 }).notNull(),
  status: timeOffRequestStatusEnum("status").default("pending").notNull(),
  notes: text("notes"),
  reviewedBy: integer("reviewed_by").references(() => employees.id),
  reviewedAt: timestamp("reviewed_at"),
  reviewNotes: text("review_notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const timeOffRequestsRelations = relations(
  timeOffRequests,
  ({ one }) => ({
    employee: one(employees, {
      fields: [timeOffRequests.employeeId],
      references: [employees.id],
    }),
    policy: one(timeOffPolicies, {
      fields: [timeOffRequests.policyId],
      references: [timeOffPolicies.id],
    }),
    reviewer: one(employees, {
      fields: [timeOffRequests.reviewedBy],
      references: [employees.id],
    }),
  })
);

export const emergencyContacts = pgTable("emergency_contacts", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => employees.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  relationship: text("relationship"),
  phone: text("phone").notNull(),
  alternatePhone: text("alternate_phone"),
  email: text("email"),
  isPrimary: boolean("is_primary").default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const profileChangeStatusEnum = pgEnum("profile_change_status", [
  "pending",
  "approved",
  "rejected",
]);

export const profileChangeRequests = pgTable("profile_change_requests", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => employees.id, { onDelete: "cascade" }),
  requestedById: integer("requested_by_id")
    .notNull()
    .references(() => employees.id),
  reviewedById: integer("reviewed_by_id").references(() => employees.id),
  fieldGroup: text("field_group").notNull(),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
  previousValues: jsonb("previous_values").$type<Record<string, unknown>>(),
  status: profileChangeStatusEnum("status").default("pending").notNull(),
  reviewNotes: text("review_notes"),
  reviewedAt: timestamp("reviewed_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const employeeNotes = pgTable("employee_notes", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => employees.id, { onDelete: "cascade" }),
  authorId: integer("author_id")
    .notNull()
    .references(() => employees.id),
  content: text("content").notNull(),
  isConfidential: boolean("is_confidential").default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const taskTemplates = pgTable("task_templates", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  taskType: text("task_type").notNull(),
  description: text("description"),
  assignedToRole: text("assigned_to_role"),
  dueDaysFromStart: integer("due_days_from_start"),
  orderIndex: integer("order_index").default(0),
  track: checklistTrackEnum("track"),
  region: text("region"),
  offboardingKind: offboardingKindEnum("offboarding_kind"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const employeeTasks = pgTable("employee_tasks", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => employees.id, { onDelete: "cascade" }),
  templateId: integer("template_id").references(() => taskTemplates.id),
  taskType: text("task_type").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  assignedToId: integer("assigned_to_id").references(() => employees.id),
  status: taskStatusEnum("status").default("pending").notNull(),
  dueDate: date("due_date"),
  completedAt: timestamp("completed_at"),
  track: checklistTrackEnum("track"),
  region: text("region"),
  offboardingKind: offboardingKindEnum("offboarding_kind"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const auditLogs = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").references(() => employees.id),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id").notNull(),
  changes: jsonb("changes"),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  employee: one(employees, {
    fields: [auditLogs.employeeId],
    references: [employees.id],
  }),
}));

// Hiring / ATS Tables

export const jobOpeningStatusEnum = pgEnum("job_opening_status", [
  "draft",
  "open",
  "on_hold",
  "filled",
  "canceled",
]);

export const candidateStageEnum = pgEnum("candidate_stage", [
  "new",
  "phone_screen",
  "interview",
  "offer",
  "hired",
  "rejected",
]);

export const candidateSourceEnum = pgEnum("candidate_source", [
  "linkedin",
  "indeed",
  "glassdoor",
  "referral",
  "direct",
  "other",
]);

/** Per-job proximity rule for AI candidate matching. */
export const locationRequirementEnum = pgEnum("location_requirement", [
  "none",
  "near_office",
  "near_customers",
  "near_office_or_customers",
]);

export const jobOpenings = pgTable("job_openings", {
  id: serial("id").primaryKey(),
  bambooId: text("bamboo_id").unique(),
  title: text("title").notNull(),
  departmentId: integer("department_id").references(() => departments.id),
  locationId: integer("location_id").references(() => locations.id),
  hiringLeadId: integer("hiring_lead_id").references(() => employees.id),
  status: jobOpeningStatusEnum("status").default("draft").notNull(),
  bambooStatusId: text("bamboo_status_id"),
  bambooStatusLabel: text("bamboo_status_label"),
  employmentType: text("employment_type").notNull(), // full_time, part_time, contractor
  description: text("description"),
  requirements: text("requirements"),
  openDate: date("open_date"),
  closeDate: date("close_date"),
  locationRequirement: locationRequirementEnum("location_requirement")
    .default("none")
    .notNull(),
  locationMaxDistanceKm: integer("location_max_distance_km").default(50).notNull(),
  locationWeight: integer("location_weight").default(0).notNull(),
  rfrNumber: text("rfr_number"),
  internalJobCode: text("internal_job_code"),
  interviewGuideUrl: text("interview_guide_url"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const pipelineStages = pgTable("pipeline_stages", {
  id: serial("id").primaryKey(),
  label: text("label").notNull().unique(),
  sortOrder: integer("sort_order").default(0).notNull(),
  mapsToStage: candidateStageEnum("maps_to_stage").default("new").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const candidates = pgTable(
  "candidates",
  {
    id: serial("id").primaryKey(),
    bambooId: text("bamboo_id").unique(),
    jobOpeningId: integer("job_opening_id")
      .notNull()
      .references(() => jobOpenings.id, { onDelete: "cascade" }),
    employeeId: integer("employee_id").references(() => employees.id, {
      onDelete: "set null",
    }),
    firstName: text("first_name").notNull(),
    lastName: text("last_name").notNull(),
    email: text("email").notNull(),
    phone: text("phone"),
    resumeUrl: text("resume_url"),
    resumeBambooFileId: text("resume_bamboo_file_id"),
    resumeBlobUrl: text("resume_blob_url"),
    linkedinUrl: text("linkedin_url"),
    source: candidateSourceEnum("source").default("other").notNull(),
    sourceDetail: text("source_detail"),
    stage: candidateStageEnum("stage").default("new").notNull(),
    pipelineStageId: integer("pipeline_stage_id").references(() => pipelineStages.id),
    bambooStatusId: text("bamboo_status_id"),
    bambooStatusLabel: text("bamboo_status_label"),
    rating: integer("rating"), // 1-5 stars
    coverLetter: text("cover_letter"),
    addressCity: text("address_city"),
    addressProvince: text("address_province"),
    addressPostalCode: text("address_postal_code"),
    addressCountry: text("address_country"),
    resumeContentHash: text("resume_content_hash"),
    atsDetailImportedAt: timestamp("ats_detail_imported_at"),
    appliedAt: timestamp("applied_at").defaultNow().notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => ({
    employeeIdUnique: uniqueIndex("candidates_employee_id_unique").on(
      table.employeeId
    ),
  })
);

export const candidateNotes = pgTable("candidate_notes", {
  id: serial("id").primaryKey(),
  candidateId: integer("candidate_id")
    .notNull()
    .references(() => candidates.id, { onDelete: "cascade" }),
  authorId: integer("author_id")
    .notNull()
    .references(() => employees.id),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const candidateApplicationAnswers = pgTable(
  "candidate_application_answers",
  {
    id: serial("id").primaryKey(),
    candidateId: integer("candidate_id")
      .notNull()
      .references(() => candidates.id, { onDelete: "cascade" }),
    bambooQuestionId: text("bamboo_question_id").notNull(),
    question: text("question").notNull(),
    answer: text("answer"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => ({
    candidateQuestionUnique: uniqueIndex(
      "candidate_application_answers_candidate_question_unique"
    ).on(table.candidateId, table.bambooQuestionId),
  })
);

export const candidateApplicationComments = pgTable(
  "candidate_application_comments",
  {
    id: serial("id").primaryKey(),
    candidateId: integer("candidate_id")
      .notNull()
      .references(() => candidates.id, { onDelete: "cascade" }),
    bambooId: text("bamboo_id").notNull().unique(),
    authorName: text("author_name"),
    authorBambooId: text("author_bamboo_id"),
    content: text("content").notNull(),
    commentedAt: timestamp("commented_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  }
);

export const candidateStatusHistory = pgTable("candidate_status_history", {
  id: serial("id").primaryKey(),
  candidateId: integer("candidate_id")
    .notNull()
    .references(() => candidates.id, { onDelete: "cascade" }),
  bambooEventId: text("bamboo_event_id").notNull().unique(),
  bambooStatusId: text("bamboo_status_id"),
  statusLabel: text("status_label").notNull(),
  changedAt: timestamp("changed_at"),
  changedByName: text("changed_by_name"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const interviewScorecards = pgTable("interview_scorecards", {
  id: serial("id").primaryKey(),
  candidateId: integer("candidate_id")
    .notNull()
    .references(() => candidates.id, { onDelete: "cascade" }),
  interviewerId: integer("interviewer_id").references(() => employees.id),
  overallScore: integer("overall_score"),
  recommendation: text("recommendation"),
  notes: text("notes"),
  submittedAt: timestamp("submitted_at").defaultNow().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const offerLetters = pgTable("offer_letters", {
  id: serial("id").primaryKey(),
  candidateId: integer("candidate_id")
    .notNull()
    .references(() => candidates.id, { onDelete: "cascade" }),
  jobTitle: text("job_title").notNull(),
  salary: decimal("salary", { precision: 12, scale: 2 }),
  startDate: date("start_date"),
  signedAt: timestamp("signed_at"),
  documentUrl: text("document_url"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const jobOpeningsRelations = relations(jobOpenings, ({ one, many }) => ({
  department: one(departments, {
    fields: [jobOpenings.departmentId],
    references: [departments.id],
  }),
  location: one(locations, {
    fields: [jobOpenings.locationId],
    references: [locations.id],
  }),
  hiringLead: one(employees, {
    fields: [jobOpenings.hiringLeadId],
    references: [employees.id],
  }),
  candidates: many(candidates),
}));

export const candidatesRelations = relations(candidates, ({ one, many }) => ({
  jobOpening: one(jobOpenings, {
    fields: [candidates.jobOpeningId],
    references: [jobOpenings.id],
  }),
  employee: one(employees, {
    fields: [candidates.employeeId],
    references: [employees.id],
  }),
  notes: many(candidateNotes),
  applicationAnswers: many(candidateApplicationAnswers),
  applicationComments: many(candidateApplicationComments),
  statusHistory: many(candidateStatusHistory),
  offerLetter: one(offerLetters),
}));

export const candidateNotesRelations = relations(candidateNotes, ({ one }) => ({
  candidate: one(candidates, {
    fields: [candidateNotes.candidateId],
    references: [candidates.id],
  }),
  author: one(employees, {
    fields: [candidateNotes.authorId],
    references: [employees.id],
  }),
}));

export const offerLettersRelations = relations(offerLetters, ({ one }) => ({
  candidate: one(candidates, {
    fields: [offerLetters.candidateId],
    references: [candidates.id],
  }),
}));

export const candidateApplicationAnswersRelations = relations(
  candidateApplicationAnswers,
  ({ one }) => ({
    candidate: one(candidates, {
      fields: [candidateApplicationAnswers.candidateId],
      references: [candidates.id],
    }),
  })
);

export const candidateApplicationCommentsRelations = relations(
  candidateApplicationComments,
  ({ one }) => ({
    candidate: one(candidates, {
      fields: [candidateApplicationComments.candidateId],
      references: [candidates.id],
    }),
  })
);

export const candidateStatusHistoryRelations = relations(
  candidateStatusHistory,
  ({ one }) => ({
    candidate: one(candidates, {
      fields: [candidateStatusHistory.candidateId],
      references: [candidates.id],
    }),
  })
);

// Access Control Tables

export const employeeAccessScopes = pgTable(
  "employee_access_scopes",
  {
    id: serial("id").primaryKey(),
    employeeId: integer("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    locationId: integer("location_id").references(() => locations.id, {
      onDelete: "cascade",
    }),
    country: text("country"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => ({
    employeeLocationCountry: uniqueIndex("employee_access_scopes_unique").on(
      table.employeeId,
      table.locationId,
      table.country
    ),
  })
);

export const accessLevels = pgTable("access_levels", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  code: text("code").notNull().unique(),
  description: text("description"),
  canViewCompensation: boolean("can_view_compensation").default(false).notNull(),
  canEditCompensation: boolean("can_edit_compensation").default(false).notNull(),
  canViewSensitivePersonalInfo: boolean("can_view_sensitive_personal_info").default(false).notNull(),
  canEditSensitivePersonalInfo: boolean("can_edit_sensitive_personal_info").default(false).notNull(),
  canViewBankInfo: boolean("can_view_bank_info").default(false).notNull(),
  canEditBankInfo: boolean("can_edit_bank_info").default(false).notNull(),
  canManageUsers: boolean("can_manage_users").default(false).notNull(),
  canManageSettings: boolean("can_manage_settings").default(false).notNull(),
  canApproveTimeOff: boolean("can_approve_time_off").default(false).notNull(),
  canApproveCompensationChanges: boolean("can_approve_compensation_changes").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const approvalWorkflowTypeEnum = pgEnum("approval_workflow_type", [
  "time_off",
  "compensation_change",
  "employment_status_change",
  "job_info_change",
  "information_update",
  "promotion",
]);

export const approvalWorkflows = pgTable("approval_workflows", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  type: approvalWorkflowTypeEnum("type").notNull(),
  enabled: boolean("enabled").default(true).notNull(),
  requiresManagerApproval: boolean("requires_manager_approval").default(true).notNull(),
  requiresAdminApproval: boolean("requires_admin_approval").default(false).notNull(),
  autoApproveAfterDays: integer("auto_approve_after_days"),
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const approvalWorkflowSteps = pgTable("approval_workflow_steps", {
  id: serial("id").primaryKey(),
  workflowId: integer("workflow_id")
    .notNull()
    .references(() => approvalWorkflows.id, { onDelete: "cascade" }),
  stepOrder: integer("step_order").notNull(),
  approverRole: text("approver_role").notNull(), // "manager", "admin", "hr", etc.
  requiredCount: integer("required_count").default(1).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const approvalRequestStatusEnum = pgEnum("approval_request_status", [
  "pending",
  "approved",
  "rejected",
  "cancelled",
]);

export const approvalRequests = pgTable("approval_requests", {
  id: serial("id").primaryKey(),
  workflowId: integer("workflow_id")
    .notNull()
    .references(() => approvalWorkflows.id),
  entityType: text("entity_type").notNull(), // "time_off_request", "timesheet", etc.
  entityId: integer("entity_id").notNull(),
  requesterId: integer("requester_id")
    .notNull()
    .references(() => employees.id),
  status: approvalRequestStatusEnum("status").default("pending").notNull(),
  currentStep: integer("current_step").default(1).notNull(),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const approvalRequestSteps = pgTable("approval_request_steps", {
  id: serial("id").primaryKey(),
  approvalRequestId: integer("approval_request_id")
    .notNull()
    .references(() => approvalRequests.id, { onDelete: "cascade" }),
  stepOrder: integer("step_order").notNull(),
  approverId: integer("approver_id").references(() => employees.id),
  status: approvalRequestStatusEnum("status").default("pending").notNull(),
  comments: text("comments"),
  reviewedAt: timestamp("reviewed_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const customFieldTypeEnum = pgEnum("custom_field_type", [
  "text",
  "number",
  "date",
  "select",
  "textarea",
  "checkbox",
]);

export const customFieldVisibilityEnum = pgEnum("custom_field_visibility", [
  "everyone",
  "manager_hr",
  "hr_only",
]);

export const employeeAssets = pgTable("employee_assets", {
  id: serial("id").primaryKey(),
  bambooId: text("bamboo_id").unique(),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => employees.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  category: text("category"),
  serialNumber: text("serial_number"),
  assignedDate: date("assigned_date"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const employeeDependents = pgTable("employee_dependents", {
  id: serial("id").primaryKey(),
  bambooId: text("bamboo_id").unique(),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => employees.id, { onDelete: "cascade" }),
  firstName: text("first_name").notNull(),
  lastName: text("last_name"),
  relationship: text("relationship"),
  birthDate: date("birth_date"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const customFields = pgTable("custom_fields", {
  id: serial("id").primaryKey(),
  bambooId: text("bamboo_id").unique(),
  name: text("name").notNull(),
  fieldType: customFieldTypeEnum("field_type").notNull(),
  entityType: text("entity_type").notNull(), // "employee", "job", "compensation", etc.
  section: text("section"), // which tab/section to display in
  options: text("options"), // JSON array for select type
  isRequired: boolean("is_required").default(false).notNull(),
  orderIndex: integer("order_index").default(0),
  visibility: customFieldVisibilityEnum("visibility").default("everyone").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const customFieldValues = pgTable(
  "custom_field_values",
  {
    id: serial("id").primaryKey(),
    customFieldId: integer("custom_field_id")
      .notNull()
      .references(() => customFields.id, { onDelete: "cascade" }),
    entityId: integer("entity_id").notNull(), // ID of the employee, job, etc.
    value: text("value"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => ({
    fieldEntityUnique: uniqueIndex("custom_field_values_field_entity_unique").on(
      table.customFieldId,
      table.entityId
    ),
  })
);

export const employeeCompensationTableRows = pgTable(
  "employee_compensation_table_rows",
  {
    id: serial("id").primaryKey(),
    bambooId: text("bamboo_id").unique(),
    employeeId: integer("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    tableAlias: text("table_alias").notNull(),
    rowData: jsonb("row_data").$type<Record<string, unknown>>().notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => ({
    employeeAliasIdx: index("employee_comp_table_rows_employee_alias_idx").on(
      table.employeeId,
      table.tableAlias
    ),
  })
);

export const peopleViews = pgTable("people_views", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  userId: integer("user_id")
    .notNull()
    .references(() => employees.id, { onDelete: "cascade" }),
  columns: text("columns").notNull(), // JSON array of column names
  filters: text("filters"), // JSON object of filter criteria
  sortBy: text("sort_by"),
  sortOrder: text("sort_order").default("asc"),
  isDefault: boolean("is_default").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const holidays = pgTable("holidays", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  date: date("date").notNull(),
  country: text("country").notNull(), // CA, US, IN
  locationId: integer("location_id").references(() => locations.id),
  calendarId: integer("calendar_id").references(() => holidayCalendars.id),
  isRecurring: boolean("is_recurring").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const timeOffBalanceAdjustments = pgTable("time_off_balance_adjustments", {
  id: serial("id").primaryKey(),
  balanceId: integer("balance_id")
    .notNull()
    .references(() => timeOffBalances.id, { onDelete: "cascade" }),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  reason: text("reason").notNull(),
  adjustedBy: integer("adjusted_by")
    .notNull()
    .references(() => employees.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const timeOffAccrualRuns = pgTable(
  "time_off_accrual_runs",
  {
    id: serial("id").primaryKey(),
    balanceId: integer("balance_id")
      .notNull()
      .references(() => timeOffBalances.id, { onDelete: "cascade" }),
    periodKey: text("period_key").notNull(),
    amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    uniqueBalancePeriod: uniqueIndex("time_off_accrual_runs_balance_period").on(
      table.balanceId,
      table.periodKey
    ),
  })
);

export const employeeEducation = pgTable("employee_education", {
  id: serial("id").primaryKey(),
  bambooId: text("bamboo_id").unique(),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => employees.id, { onDelete: "cascade" }),
  institution: text("institution").notNull(),
  degree: text("degree"),
  fieldOfStudy: text("field_of_study"),
  startDate: date("start_date"),
  endDate: date("end_date"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const employeeVisas = pgTable("employee_visas", {
  id: serial("id").primaryKey(),
  bambooId: text("bamboo_id").unique(),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => employees.id, { onDelete: "cascade" }),
  visaType: text("visa_type").notNull(),
  country: text("country").notNull(),
  documentNumber: text("document_number"),
  issuedDate: date("issued_date"),
  expiryDate: date("expiry_date"),
  status: text("status").default("active").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const documentCategoryEnum = pgEnum("document_category", [
  "contract",
  "tax_form",
  "benefits",
  "performance",
  "policy",
  "other",
  "letter",
]);

export const documentStatusEnum = pgEnum("document_status", [
  "draft",
  "pending_signature",
  "signed",
  "archived",
]);

export const documents = pgTable("documents", {
  id: serial("id").primaryKey(),
  bambooId: text("bamboo_id").unique(),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => employees.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  category: documentCategoryEnum("category").notNull(),
  bambooCategory: text("bamboo_category"),
  restricted: boolean("restricted").default(false).notNull(),
  status: documentStatusEnum("status").default("draft").notNull(),
  fileUrl: text("file_url"),
  body: text("body"),
  letterTemplateId: integer("letter_template_id").references(
    () => letterTemplates.id
  ),
  containsCompensation: boolean("contains_compensation").default(false).notNull(),
  signedAt: timestamp("signed_at"),
  signedBy: integer("signed_by").references(() => employees.id),
  uploadedBy: integer("uploaded_by")
    .notNull()
    .references(() => employees.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const signatureRequestStatusEnum = pgEnum("signature_request_status", [
  "draft",
  "sent",
  "viewed",
  "signed",
  "declined",
  "voided",
]);

/** vSign envelope tracked against an employee document. Send is never implicit. */
export const signatureRequests = pgTable(
  "signature_requests",
  {
    id: serial("id").primaryKey(),
    documentId: integer("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    employeeId: integer("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    requestedBy: integer("requested_by")
      .notNull()
      .references(() => employees.id),
    vsignEnvelopeId: text("vsign_envelope_id").unique(),
    status: signatureRequestStatusEnum("status").default("draft").notNull(),
    senderEmail: text("sender_email").notNull(),
    signerEmail: text("signer_email").notNull(),
    signerName: text("signer_name").notNull(),
    signedPdfUrl: text("signed_pdf_url"),
    certificateUrl: text("certificate_url"),
    previewedAt: timestamp("previewed_at"),
    sentAt: timestamp("sent_at"),
    viewedAt: timestamp("viewed_at"),
    completedAt: timestamp("completed_at"),
    lastEventType: text("last_event_type"),
    lastEventAt: timestamp("last_event_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => ({
    documentIdx: index("signature_requests_document_idx").on(table.documentId),
    employeeIdx: index("signature_requests_employee_idx").on(table.employeeId),
    statusIdx: index("signature_requests_status_idx").on(table.status),
  })
);

export const companyFiles = pgTable("company_files", {
  id: serial("id").primaryKey(),
  bambooId: text("bamboo_id").notNull().unique(),
  title: text("title").notNull(),
  bambooCategory: text("bamboo_category"),
  category: documentCategoryEnum("category").notNull(),
  restricted: boolean("restricted").default(false).notNull(),
  containsCompensation: boolean("contains_compensation").default(false).notNull(),
  fileUrl: text("file_url"),
  sizeBytes: integer("size_bytes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const trainingCourses = pgTable("training_courses", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  category: text("category"),
  durationHours: decimal("duration_hours", { precision: 5, scale: 2 }),
  isRequired: boolean("is_required").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const trainingStatusEnum = pgEnum("training_status", [
  "pending",
  "completed",
  "overdue",
]);

export const trainingCompletions = pgTable("training_completions", {
  id: serial("id").primaryKey(),
  courseId: integer("course_id")
    .notNull()
    .references(() => trainingCourses.id, { onDelete: "cascade" }),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => employees.id, { onDelete: "cascade" }),
  status: trainingStatusEnum("status").default("pending").notNull(),
  dueDate: timestamp("due_date"),
  completedAt: timestamp("completed_at"),
  score: integer("score"),
  expiresAt: timestamp("expires_at"),
  certificateUrl: text("certificate_url"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const enpsSurveys = pgTable("enps_surveys", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  question: text("question").notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  closedAt: timestamp("closed_at"),
});

export const enpsResponses = pgTable("enps_responses", {
  id: serial("id").primaryKey(),
  surveyId: integer("survey_id")
    .notNull()
    .references(() => enpsSurveys.id, { onDelete: "cascade" }),
  score: integer("score").notNull(), // 0-10
  comment: text("comment"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const webhooks = pgTable("webhooks", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  url: text("url").notNull(),
  events: text("events").notNull(), // JSON array of event types
  secret: text("secret").notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const rateLimits = pgTable("rate_limits", {
  id: serial("id").primaryKey(),
  identifier: text("identifier").notNull(), // IP address or user ID
  endpoint: text("endpoint").notNull(),
  attempts: integer("attempts").default(0).notNull(),
  windowStart: timestamp("window_start").defaultNow().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  identifierEndpointUid: uniqueIndex("rate_limits_identifier_endpoint_uidx").on(
    table.identifier,
    table.endpoint
  ),
}));

export const enpsSurveyParticipants = pgTable(
  "enps_survey_participants",
  {
    id: serial("id").primaryKey(),
    surveyId: integer("survey_id")
      .notNull()
      .references(() => enpsSurveys.id, { onDelete: "cascade" }),
    employeeId: integer("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    hasResponded: boolean("has_responded").default(false).notNull(),
    respondedAt: timestamp("responded_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    surveyEmployeeIdx: index("enps_survey_participants_survey_employee_idx").on(
      table.surveyId,
      table.employeeId
    ),
  })
);

export const timesheetStatusEnum = pgEnum("timesheet_status", [
  "draft",
  "submitted",
  "approved",
  "rejected",
]);

export const timeClocks = pgTable("time_clocks", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => employees.id, { onDelete: "cascade" }),
  clockIn: timestamp("clock_in").notNull(),
  clockOut: timestamp("clock_out"),
  breakMinutes: integer("break_minutes").default(0),
  breakStart: timestamp("break_start"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const timesheets = pgTable("timesheets", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => employees.id, { onDelete: "cascade" }),
  workflowId: integer("workflow_id").references(() => approvalWorkflows.id),
  weekStartDate: date("week_start_date").notNull(),
  weekEndDate: date("week_end_date").notNull(),
  totalHours: decimal("total_hours", { precision: 5, scale: 2 }).notNull(),
  status: timesheetStatusEnum("status").default("draft").notNull(),
  submittedAt: timestamp("submitted_at"),
  reviewedBy: integer("reviewed_by").references(() => employees.id),
  reviewedAt: timestamp("reviewed_at"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const approvalWorkflowsRelations = relations(approvalWorkflows, ({ many }) => ({
  steps: many(approvalWorkflowSteps),
}));

export const approvalWorkflowStepsRelations = relations(approvalWorkflowSteps, ({ one }) => ({
  workflow: one(approvalWorkflows, {
    fields: [approvalWorkflowSteps.workflowId],
    references: [approvalWorkflows.id],
  }),
}));

export const savedReports = pgTable("saved_reports", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => employees.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  reportType: varchar("report_type", { length: 50 }).default("custom").notNull(),
  fields: text("fields").notNull(), // JSON array
  filters: text("filters"), // JSON object
  groupBy: varchar("group_by", { length: 100 }),
  sortBy: varchar("sort_by", { length: 100 }),
  sortOrder: varchar("sort_order", { length: 10 }).default("asc"),
  isShared: boolean("is_shared").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const scheduleTypeEnum = pgEnum("schedule_type", ["daily", "weekly", "monthly"]);

export const announcements = pgTable("announcements", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  publishedById: integer("published_by_id").references(() => employees.id),
  publishedAt: timestamp("published_at").defaultNow().notNull(),
  expiresAt: timestamp("expires_at"),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const letterTemplates = pgTable("letter_templates", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  subject: text("subject"),
  body: text("body").notNull(),
  requiresSignature: boolean("requires_signature").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const bambooSyncRuns = pgTable("bamboo_sync_runs", {
  id: serial("id").primaryKey(),
  kind: text("kind").default("employees").notNull(),
  startedAt: timestamp("started_at").defaultNow().notNull(),
  finishedAt: timestamp("finished_at"),
  mode: text("mode").notNull(),
  status: text("status").notNull(),
  employeesFetched: integer("employees_fetched").default(0).notNull(),
  employeesCreated: integer("employees_created").default(0).notNull(),
  employeesUpdated: integer("employees_updated").default(0).notNull(),
  demoRemoved: integer("demo_removed").default(0).notNull(),
  latestChanged: text("latest_changed"),
  unmappedFields: jsonb("unmapped_fields").$type<string[]>(),
  datasetCounts: jsonb("dataset_counts").$type<Record<string, number>>(),
  checkpoint: jsonb("checkpoint").$type<Record<string, unknown>>(),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/** Latest Bank of Canada Valet daily FX observations, CAD per 1 unit of currency. */
export const fxDailyRates = pgTable(
  "fx_daily_rates",
  {
    id: serial("id").primaryKey(),
    currency: text("currency").notNull(),
    cadPerUnit: decimal("cad_per_unit", { precision: 18, scale: 8 }).notNull(),
    rateDate: date("rate_date").notNull(),
    source: text("source").notNull(),
    fetchedAt: timestamp("fetched_at").defaultNow().notNull(),
  },
  (table) => ({
    currencyRateDate: uniqueIndex("fx_daily_rates_currency_rate_date_uidx").on(
      table.currency,
      table.rateDate
    ),
  })
);

export const scheduledReports = pgTable("scheduled_reports", {
  id: serial("id").primaryKey(),
  savedReportId: integer("saved_report_id")
    .notNull()
    .references(() => savedReports.id, { onDelete: "cascade" }),
  userId: integer("user_id")
    .notNull()
    .references(() => employees.id, { onDelete: "cascade" }),
  scheduleType: varchar("schedule_type", { length: 20 }).default("weekly").notNull(),
  scheduleDay: integer("schedule_day"), // 0-6 for weekly, 1-31 for monthly
  scheduleTime: time("schedule_time").default("09:00:00"),
  recipientEmails: text("recipient_emails").notNull(), // JSON array
  format: varchar("format", { length: 10 }).default("csv").notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  lastRunAt: timestamp("last_run_at"),
  nextRunAt: timestamp("next_run_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

/**
 * Customer location points/regions for proximity matching.
 * Designed so a later CRM/Lightdash feed can upsert by external_id.
 */
export const customerLocations = pgTable(
  "customer_locations",
  {
    id: serial("id").primaryKey(),
    label: text("label").notNull(),
    city: text("city"),
    province: text("province"),
    country: text("country").notNull(),
    postalCode: text("postal_code"),
    latitude: decimal("latitude", { precision: 9, scale: 6 }),
    longitude: decimal("longitude", { precision: 9, scale: 6 }),
    source: text("source").default("manual").notNull(),
    externalId: text("external_id"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => ({
    externalIdUidx: uniqueIndex("customer_locations_external_id_uidx").on(
      table.externalId
    ),
  })
);

/** Cached stripped résumé text + LLM summary, keyed by SHA-256 of the blob bytes. */
export const resumeSummaries = pgTable("resume_summaries", {
  contentHash: text("content_hash").primaryKey(),
  extractedText: text("extracted_text"),
  summaryJson: jsonb("summary_json").$type<{
    skills: string[];
    titles: string[];
    education: string[];
    summary: string;
    location: {
      city: string | null;
      province: string | null;
      country: string | null;
      postalCode: string | null;
    } | null;
  }>(),
  summaryModel: text("summary_model"),
  promptTokens: integer("prompt_tokens").default(0).notNull(),
  completionTokens: integer("completion_tokens").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

/** Token usage + search metadata. Does not store résumé text. */
export const candidateMatchRuns = pgTable(
  "candidate_match_runs",
  {
    id: serial("id").primaryKey(),
    employeeId: integer("employee_id").references(() => employees.id, {
      onDelete: "set null",
    }),
    jobOpeningId: integer("job_opening_id").references(() => jobOpenings.id, {
      onDelete: "set null",
    }),
    roleQuery: text("role_query").notNull(),
    filters: jsonb("filters").$type<Record<string, unknown>>(),
    resultKeys: jsonb("result_keys").$type<string[]>(),
    model: text("model"),
    promptTokens: integer("prompt_tokens").default(0).notNull(),
    completionTokens: integer("completion_tokens").default(0).notNull(),
    shortlistSize: integer("shortlist_size").default(0).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    employeeIdx: index("candidate_match_runs_employee_idx").on(table.employeeId),
    openingIdx: index("candidate_match_runs_opening_idx").on(table.jobOpeningId),
  })
);
