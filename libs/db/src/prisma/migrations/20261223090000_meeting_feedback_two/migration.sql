-- Policy quiz: organisation settings, a timer and a report for each try.
CREATE TABLE "document_quiz_settings" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "question_count" INTEGER,
    "pass_percent" INTEGER NOT NULL DEFAULT 90,
    "custom_prompt" TEXT,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "document_quiz_settings_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "document_quiz_settings_organisation_id_key" ON "document_quiz_settings"("organisation_id");

ALTER TABLE "document_quizzes" ADD COLUMN "started_at" TIMESTAMP(3);
ALTER TABLE "document_quiz_attempts" ADD COLUMN "pass_percent" INTEGER NOT NULL DEFAULT 90,
ADD COLUMN "started_at" TIMESTAMP(3),
ADD COLUMN "duration_seconds" INTEGER,
ADD COLUMN "report" JSONB;

-- Care homes: the CQC inspection buddy, home links and a log of what was sent to the buddy.
ALTER TABLE "care_homes" ADD COLUMN "inspection_buddy_name" TEXT,
ADD COLUMN "inspection_buddy_phone" TEXT,
ADD COLUMN "inspection_buddy_email" TEXT;

CREATE TABLE "care_home_links" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "care_home_links_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "care_home_links_care_home_id_idx" ON "care_home_links"("care_home_id");
ALTER TABLE "care_home_links" ADD CONSTRAINT "care_home_links_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "care_home_inspection_buddy_notes" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "occurred_on" DATE NOT NULL,
    "channel" TEXT NOT NULL,
    "note" TEXT NOT NULL,
    "author_id" TEXT NOT NULL,
    "author_name" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "care_home_inspection_buddy_notes_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "care_home_inspection_buddy_notes_care_home_id_occurred_on_idx" ON "care_home_inspection_buddy_notes"("care_home_id", "occurred_on");
ALTER TABLE "care_home_inspection_buddy_notes" ADD CONSTRAINT "care_home_inspection_buddy_notes_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Platform announcements ("What's new") and the Support page's links and documents.
ALTER TABLE "users" ADD COLUMN "whats_new_seen_at" TIMESTAMP(3);

CREATE TABLE "platform_announcements" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'NEW_FEATURE',
    "published_at" TIMESTAMP(3),
    "created_by_id" TEXT,
    "created_by_name" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "platform_announcements_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "platform_announcements_published_at_idx" ON "platform_announcements"("published_at");

CREATE TABLE "platform_support_resources" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "url" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'LINK',
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_published" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "platform_support_resources_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "platform_support_resources_is_published_sort_order_idx" ON "platform_support_resources"("is_published", "sort_order");

INSERT INTO "platform_support_resources" ("id", "title", "description", "url", "kind", "sort_order", "updated_at") VALUES
  (gen_random_uuid()::text, 'Regulations for service providers and managers', 'The Care Quality Commission''s guide to the regulations every provider and registered manager must meet.', 'https://www.cqc.org.uk/guidance-regulation/regulations-service-providers-and-managers', 'LINK', 1, CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'Artificial intelligence (AI) in social care', 'Government guidance on using AI safely and well in social care.', 'https://www.gov.uk/government/publications/artificial-intelligence-ai-in-social-care/ai-in-social-care', 'LINK', 2, CURRENT_TIMESTAMP);
