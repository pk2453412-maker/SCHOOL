BEGIN;

-- School ticket creation reads only the global SLA targets. Mutations stay platform-only.
CREATE POLICY "support_sla_school_read" ON "support_sla_policies"
FOR SELECT TO arclivo_app
USING (NULLIF(current_setting('app.current_school_id', true), '') IS NOT NULL);

-- The public status resolver can read only explicitly published maintenance notices.
CREATE POLICY "maintenance_public_status_read" ON "maintenance_schedules"
FOR SELECT TO arclivo_app
USING (
  "public_visible" = true
  AND "published_at" IS NOT NULL
  AND NULLIF(current_setting('app.public_status_resolution', true), '') = 'enabled'
);

UPDATE "support_ticket_categories"
SET "is_planned" = false,
    "updated_at" = CURRENT_TIMESTAMP
WHERE "key" IN ('billing', 'payment')
  AND "is_planned" = true;

INSERT INTO "support_ticket_categories" (
  "id", "key", "name", "description", "priority", "sort_order",
  "is_active", "is_planned", "created_at", "updated_at"
)
VALUES
  (gen_random_uuid(), 'refund', 'Refund requests', 'Billing refund questions and requests', 'HIGH', 150, true, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'commission', 'Partner commissions', 'Commission calculation, availability, and payment questions', 'HIGH', 160, true, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'withdrawal', 'Partner withdrawals', 'Withdrawal requests, delays, and payment status', 'HIGH', 170, true, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'android-app', 'Android application', 'School Android app setup, installation, and release issues', 'HIGH', 180, true, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'iphone-pwa', 'iPhone installation', 'School iPhone PWA installation and update issues', 'MEDIUM', 190, true, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'data-correction', 'Data correction', 'Authorized corrections to school account and platform records', 'MEDIUM', 200, true, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'training', 'Training', 'Product training and workflow guidance', 'LOW', 210, true, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'complaint', 'Complaint', 'Service, billing, product, or partner complaints', 'HIGH', 220, true, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "support_sla_policies" (
  "id", "key", "name", "priority", "first_response_minutes",
  "resolution_minutes", "business_timezone", "is_active", "created_at", "updated_at"
)
SELECT gen_random_uuid(), defaults."key", defaults."name", defaults."priority",
       defaults."first_response_minutes", defaults."resolution_minutes",
       'Asia/Kolkata', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM (VALUES
  ('PLATFORM_LOW', 'Low support target', 'LOW'::"SupportPriority", 480, 2880),
  ('PLATFORM_MEDIUM', 'Normal support target', 'MEDIUM'::"SupportPriority", 240, 1440),
  ('PLATFORM_HIGH', 'High support target', 'HIGH'::"SupportPriority", 60, 720),
  ('PLATFORM_URGENT', 'Urgent support target', 'URGENT'::"SupportPriority", 15, 240),
  ('PLATFORM_CRITICAL', 'Critical support target', 'CRITICAL'::"SupportPriority", 15, 240)
) AS defaults("key", "name", "priority", "first_response_minutes", "resolution_minutes")
WHERE NOT EXISTS (
  SELECT 1
  FROM "support_sla_policies" current_policy
  WHERE current_policy."priority" = defaults."priority"
    AND current_policy."is_active" = true
)
ON CONFLICT ("key") DO NOTHING;

COMMIT;
