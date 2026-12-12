CREATE TABLE IF NOT EXISTS "interview_scorecards" (
	"id" serial PRIMARY KEY NOT NULL,
	"candidate_id" integer NOT NULL,
	"interviewer_id" integer,
	"overall_score" integer,
	"recommendation" text,
	"notes" text,
	"submitted_at" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "pipeline_stages" (
	"id" serial PRIMARY KEY NOT NULL,
	"label" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"maps_to_stage" "candidate_stage" DEFAULT 'new' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "pipeline_stages_label_unique" UNIQUE("label")
);
--> statement-breakpoint
ALTER TABLE "candidates" ADD COLUMN "pipeline_stage_id" integer;--> statement-breakpoint
ALTER TABLE "job_openings" ADD COLUMN "rfr_number" text;--> statement-breakpoint
ALTER TABLE "job_openings" ADD COLUMN "internal_job_code" text;--> statement-breakpoint
ALTER TABLE "job_openings" ADD COLUMN "interview_guide_url" text;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "interview_scorecards" ADD CONSTRAINT "interview_scorecards_candidate_id_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."candidates"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "interview_scorecards" ADD CONSTRAINT "interview_scorecards_interviewer_id_employees_id_fk" FOREIGN KEY ("interviewer_id") REFERENCES "public"."employees"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "candidates" ADD CONSTRAINT "candidates_pipeline_stage_id_pipeline_stages_id_fk" FOREIGN KEY ("pipeline_stage_id") REFERENCES "public"."pipeline_stages"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
INSERT INTO "pipeline_stages" ("label", "sort_order", "maps_to_stage")
SELECT v.label, v.sort_order::integer, v.maps_to_stage::candidate_stage
FROM (
  VALUES
    ('New', 0, 'new'),
    ('Talent Acquistion Lead Review', 10, 'new'),
    ('Profile Screen Reject', 20, 'rejected'),
    ('Out of Salary Range', 30, 'rejected'),
    ('Phone Screen', 40, 'phone_screen'),
    ('Interview', 50, 'interview'),
    ('Offer', 60, 'offer'),
    ('Offer Signed', 70, 'offer'),
    ('Hired', 80, 'hired'),
    ('Rejected', 90, 'rejected')
) AS v(label, sort_order, maps_to_stage)
WHERE NOT EXISTS (
  SELECT 1 FROM "pipeline_stages" existing WHERE existing.label = v.label
);--> statement-breakpoint
INSERT INTO "pipeline_stages" ("label", "sort_order", "maps_to_stage")
SELECT src.label, 100 + (row_number() OVER (ORDER BY src.label))::integer * 10, 'new'::candidate_stage
FROM (
  SELECT DISTINCT trim(label) AS label
  FROM (
    SELECT "bamboo_status_label" AS label FROM "candidates"
    UNION
    SELECT "status_label" AS label FROM "candidate_status_history"
  ) labels
  WHERE label IS NOT NULL AND trim(label) <> ''
) src
WHERE NOT EXISTS (
  SELECT 1 FROM "pipeline_stages" existing WHERE existing.label = src.label
);--> statement-breakpoint
UPDATE "candidates" c
SET "pipeline_stage_id" = s.id
FROM "pipeline_stages" s
WHERE c."pipeline_stage_id" IS NULL
  AND c."bamboo_status_label" IS NOT NULL
  AND s.label = c."bamboo_status_label";
