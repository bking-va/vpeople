-- Idempotent People Ops custom field definitions (BambooHR Part B).
-- Does not insert employee values and does not touch workflows.
INSERT INTO "custom_fields" (
  "bamboo_id",
  "name",
  "field_type",
  "entity_type",
  "section",
  "options",
  "is_required",
  "order_index",
  "visibility"
)
SELECT
  v.bamboo_id,
  v.name,
  v.field_type::custom_field_type,
  v.entity_type,
  v.section,
  NULL,
  false,
  v.order_index::integer,
  v.visibility::custom_field_visibility
FROM (
  VALUES
    ('vpeople:part-b:social-house', 'Social House', 'text', 'employee', 'personal', 20, 'everyone'),
    ('vpeople:part-b:chennai-hq-meal-preference', 'Chennai HQ meal preference', 'text', 'employee', 'personal', 21, 'hr_only'),
    ('vpeople:part-b:vendasta-id', 'Vendasta ID', 'text', 'employee', 'personal', 22, 'hr_only'),
    ('vpeople:part-b:github', 'GitHub', 'text', 'employee', 'personal', 23, 'everyone'),
    ('vpeople:part-b:google-id', 'Google ID', 'text', 'employee', 'personal', 24, 'hr_only'),
    ('vpeople:part-b:secondary-languages', 'Secondary languages', 'textarea', 'employee', 'personal', 25, 'everyone'),
    ('vpeople:part-b:yesware-soc-ii', 'In scope for Yesware SOC II', 'checkbox', 'employee', 'job', 26, 'hr_only'),
    ('vpeople:part-b:assigned-buddy', 'Assigned buddy', 'text', 'employee', 'job', 27, 'manager_hr'),
    ('vpeople:part-b:shift', 'Shift', 'text', 'employee', 'job', 28, 'manager_hr')
) AS v(bamboo_id, name, field_type, entity_type, section, order_index, visibility)
WHERE NOT EXISTS (
  SELECT 1
  FROM "custom_fields" existing
  WHERE existing.bamboo_id = v.bamboo_id
     OR (lower(existing.name) = lower(v.name) AND existing.entity_type = v.entity_type)
);
