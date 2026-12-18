-- Safeguarding, critical incidents and complaints are now one "feedback" notification category, and
-- "complaints_and_risks" is now "risks_and_alerts". Carry each person's saved choices across.
-- Where someone had chosen for several of the merged categories, the safeguarding choice wins, then incidents.
INSERT INTO "notification_preferences" ("id", "user_id", "category", "in_app", "email", "created_at", "updated_at")
SELECT DISTINCT ON ("user_id") gen_random_uuid()::text, "user_id", 'feedback', "in_app", "email", now(), now()
FROM "notification_preferences"
WHERE "category" IN ('safeguarding', 'critical_incidents')
ORDER BY "user_id", CASE "category" WHEN 'safeguarding' THEN 0 ELSE 1 END
ON CONFLICT ("user_id", "category") DO NOTHING;

UPDATE "notification_preferences" SET "category" = 'risks_and_alerts' WHERE "category" = 'complaints_and_risks'
  AND NOT EXISTS (SELECT 1 FROM "notification_preferences" other WHERE other."user_id" = "notification_preferences"."user_id" AND other."category" = 'risks_and_alerts');

DELETE FROM "notification_preferences" WHERE "category" IN ('safeguarding', 'critical_incidents', 'complaints_and_risks');
