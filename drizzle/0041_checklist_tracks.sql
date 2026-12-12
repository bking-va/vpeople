CREATE TYPE "public"."checklist_track" AS ENUM('people_ops', 'operations', 'it', 'new_hire');--> statement-breakpoint
CREATE TYPE "public"."offboarding_kind" AS ENUM('voluntary', 'involuntary', 'other');--> statement-breakpoint
ALTER TABLE "employee_tasks" ADD COLUMN "track" "checklist_track";--> statement-breakpoint
ALTER TABLE "employee_tasks" ADD COLUMN "region" text;--> statement-breakpoint
ALTER TABLE "employee_tasks" ADD COLUMN "offboarding_kind" "offboarding_kind";--> statement-breakpoint
ALTER TABLE "task_templates" ADD COLUMN "track" "checklist_track";--> statement-breakpoint
ALTER TABLE "task_templates" ADD COLUMN "region" text;--> statement-breakpoint
ALTER TABLE "task_templates" ADD COLUMN "offboarding_kind" "offboarding_kind";--> statement-breakpoint
INSERT INTO "task_templates" (
  "name",
  "task_type",
  "description",
  "assigned_to_role",
  "due_days_from_start",
  "order_index",
  "track",
  "region",
  "offboarding_kind"
)
SELECT
  v.name,
  v.task_type,
  v.description,
  v.assigned_to_role,
  v.due_days_from_start::integer,
  v.order_index::integer,
  v.track::checklist_track,
  v.region,
  v.offboarding_kind::offboarding_kind
FROM (
  VALUES
    ('Confirm start date and workspace', 'onboarding', 'Confirm the hire date, manager, and first-week plan in vPeople.', 'people_ops', 1, 1, 'people_ops', NULL, NULL),
    ('Assign a buddy', 'onboarding', 'Record the assigned buddy on the new hire profile.', 'people_ops', 3, 2, 'people_ops', NULL, NULL),
    ('Collect signed new-hire documents', 'onboarding', 'Check that required signatures are complete in vPeople.', 'people_ops', 7, 3, 'people_ops', NULL, NULL),
    ('Desk and building access', 'onboarding', 'Arrange desk, keys, and building access for the start date.', 'operations', 3, 4, 'operations', NULL, NULL),
    ('Welcome kit', 'onboarding', 'Prepare office supplies or remote kit.', 'operations', 5, 5, 'operations', NULL, NULL),
    ('Provision laptop', 'onboarding', 'Order and image a laptop for the start date.', 'it', 5, 6, 'it', NULL, NULL),
    ('Create accounts', 'onboarding', 'Create required accounts. Do this in-app; do not email the hire from vPeople.', 'it', 5, 7, 'it', NULL, NULL),
    ('Complete profile', 'onboarding', 'Fill in emergency contacts and personal details in vPeople.', 'employee', 7, 8, 'new_hire', NULL, NULL),
    ('Read the handbook', 'onboarding', 'Open the company handbook from Files and mark this task done.', 'employee', 14, 9, 'new_hire', NULL, NULL),
    ('Schedule exit conversation', 'offboarding', 'Hold the exit conversation in person or in a meeting. No employee email from vPeople.', 'people_ops', 1, 10, 'people_ops', NULL, NULL),
    ('Collect signed exit documents', 'offboarding', 'Confirm signatures and letters are on the profile.', 'people_ops', 7, 11, 'people_ops', NULL, NULL),
    ('Revoke accounts', 'offboarding', 'Disable accounts on the last day.', 'it', 0, 12, 'it', NULL, NULL),
    ('Collect equipment', 'offboarding', 'Collect laptop, keys, and badges.', 'operations', 1, 13, 'operations', NULL, NULL),
    ('Canada ROE packet', 'offboarding', 'Complete ROE-related steps for a Canada leaver.', 'people_ops', 5, 14, 'people_ops', 'CA', NULL),
    ('India clearance', 'offboarding', 'Complete India HQ clearance notes in vPeople.', 'people_ops', 5, 15, 'people_ops', 'IN', NULL),
    ('US offboarding notes', 'offboarding', 'Complete US offboarding notes in vPeople.', 'people_ops', 5, 16, 'people_ops', 'US', NULL),
    ('Voluntary knowledge transfer', 'offboarding', 'Ask the manager to record a handoff in vPeople.', 'manager', 3, 17, 'people_ops', NULL, 'voluntary'),
    ('Involuntary access freeze', 'offboarding', 'Confirm access is frozen on the notice date.', 'it', 0, 18, 'people_ops', NULL, 'involuntary'),
    ('Other-type offboarding notes', 'offboarding', 'Record the offboarding type notes on the profile.', 'people_ops', 2, 19, 'people_ops', NULL, 'other')
) AS v(name, task_type, description, assigned_to_role, due_days_from_start, order_index, track, region, offboarding_kind)
WHERE NOT EXISTS (
  SELECT 1
  FROM "task_templates" existing
  WHERE lower(existing.name) = lower(v.name)
    AND existing.task_type = v.task_type
);