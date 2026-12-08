-- CreateEnum
CREATE TYPE "inspection_category" AS ENUM ('INTERNAL', 'CROSS_HOME', 'ORGANISATION', 'EXTERNAL');
-- AlterEnum
ALTER TYPE "cqc_assessment_status" ADD VALUE 'PENDING_APPROVAL';
-- AlterEnum
ALTER TYPE "cqc_assessment_type" ADD VALUE 'ONE_OFF_TRIAL';
-- AlterTable
ALTER TABLE "assessment_frameworks" ADD COLUMN     "is_platform" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "item_kind" TEXT NOT NULL DEFAULT 'STATEMENT',
ADD COLUMN     "item_label" TEXT NOT NULL DEFAULT 'Statement',
ADD COLUMN     "platform_key" TEXT;
-- AlterTable
ALTER TABLE "audit_templates" ADD COLUMN     "audit_type" TEXT NOT NULL DEFAULT 'ANY';
-- AlterTable
ALTER TABLE "audits" ADD COLUMN     "audit_type" TEXT NOT NULL DEFAULT 'INTERNAL',
ADD COLUMN     "external_body" TEXT,
ADD COLUMN     "external_contact" TEXT;
-- AlterTable
ALTER TABLE "complaints" ADD COLUMN     "acknowledgement_method" TEXT,
ADD COLUMN     "actions_already_taken" TEXT,
ADD COLUMN     "channel" TEXT,
ADD COLUMN     "duty_of_candour" TEXT,
ADD COLUMN     "investigation_required" BOOLEAN,
ADD COLUMN     "lessons_learned" TEXT,
ADD COLUMN     "notifiable" TEXT,
ADD COLUMN     "provider_type" TEXT,
ADD COLUMN     "received_by_id" TEXT,
ADD COLUMN     "related_incident_id" TEXT,
ADD COLUMN     "resident_id" TEXT,
ADD COLUMN     "resolved_state" TEXT,
ADD COLUMN     "severity" "risk_level";
-- AlterTable
ALTER TABLE "cqc_assessment_items" ADD COLUMN     "action_id" TEXT,
ADD COLUMN     "answers" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "breach_indicators" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "calculated_rating" "cqc_rating_level",
ADD COLUMN     "domains" "cqc_domain"[] DEFAULT ARRAY[]::"cqc_domain"[],
ADD COLUMN     "evidence_requirements" TEXT,
ADD COLUMN     "override_reason" TEXT,
ADD COLUMN     "rating_overridden" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "score" DOUBLE PRECISION;
-- AlterTable
ALTER TABLE "cqc_assessments" ADD COLUMN     "approver_id" TEXT,
ADD COLUMN     "category" "inspection_category" NOT NULL DEFAULT 'INTERNAL',
ADD COLUMN     "connected_assessment_id" TEXT,
ADD COLUMN     "external_body" TEXT,
ADD COLUMN     "framework_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "member_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "recurrence" JSONB,
ADD COLUMN     "related_action_id" TEXT,
ADD COLUMN     "review_comments" TEXT,
ADD COLUMN     "reviewed_at" TIMESTAMP(3),
ADD COLUMN     "reviewed_by_id" TEXT,
ADD COLUMN     "reviewer_id" TEXT,
ADD COLUMN     "selected_item_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "series_id" TEXT;
-- AlterTable
ALTER TABLE "kloes" ADD COLUMN     "breach_indicators" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "domains" "cqc_domain"[] DEFAULT ARRAY[]::"cqc_domain"[];
-- AlterTable
ALTER TABLE "quality_statements" ADD COLUMN     "breach_indicators" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "domains" "cqc_domain"[] DEFAULT ARRAY[]::"cqc_domain"[];
-- CreateTable
CREATE TABLE "inspection_outcomes" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "inspector_body" TEXT NOT NULL DEFAULT 'CQC',
    "inspected_at" TIMESTAMP(3) NOT NULL,
    "published_at" TIMESTAMP(3),
    "overall_rating" "cqc_rating_level" NOT NULL,
    "domain_ratings" JSONB NOT NULL DEFAULT '{}',
    "summary" TEXT,
    "report_url" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,
    CONSTRAINT "inspection_outcomes_pkey" PRIMARY KEY ("id")
);
-- CreateTable
CREATE TABLE "compliments" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "provider_type" TEXT NOT NULL,
    "provider_name" TEXT,
    "provider_contact" TEXT,
    "received_at" TIMESTAMP(3) NOT NULL,
    "resident_id" TEXT,
    "received_by_id" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "nature" TEXT NOT NULL,
    "details" TEXT NOT NULL,
    "actions_taken" TEXT,
    "staff_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "share_with_team" BOOLEAN,
    "staff_recognition" BOOLEAN,
    "acknowledged" BOOLEAN NOT NULL DEFAULT false,
    "acknowledged_at" TIMESTAMP(3),
    "acknowledgement_method" TEXT,
    "shared_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,
    CONSTRAINT "compliments_pkey" PRIMARY KEY ("id")
);
-- CreateTable
CREATE TABLE "lessons_learned" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT,
    "reference" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "what_happened" TEXT NOT NULL,
    "what_we_learned" TEXT NOT NULL,
    "what_we_will_change" TEXT,
    "source_group" TEXT NOT NULL DEFAULT 'OTHER',
    "corrective_action_id" TEXT,
    "source_reference" TEXT,
    "source_title" TEXT,
    "share_scope" TEXT NOT NULL DEFAULT 'HOME',
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "owner_id" TEXT NOT NULL,
    "shared_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,
    CONSTRAINT "lessons_learned_pkey" PRIMARY KEY ("id")
);
-- CreateIndex
CREATE INDEX "inspection_outcomes_organisation_id_care_home_id_inspected__idx" ON "inspection_outcomes"("organisation_id", "care_home_id", "inspected_at");
-- CreateIndex
CREATE UNIQUE INDEX "inspection_outcomes_organisation_id_reference_key" ON "inspection_outcomes"("organisation_id", "reference");
-- CreateIndex
CREATE INDEX "compliments_organisation_id_care_home_id_received_at_idx" ON "compliments"("organisation_id", "care_home_id", "received_at");
-- CreateIndex
CREATE UNIQUE INDEX "compliments_organisation_id_reference_key" ON "compliments"("organisation_id", "reference");
-- CreateIndex
CREATE INDEX "lessons_learned_organisation_id_care_home_id_status_idx" ON "lessons_learned"("organisation_id", "care_home_id", "status");
-- CreateIndex
CREATE INDEX "lessons_learned_corrective_action_id_idx" ON "lessons_learned"("corrective_action_id");
-- CreateIndex
CREATE UNIQUE INDEX "lessons_learned_organisation_id_reference_key" ON "lessons_learned"("organisation_id", "reference");

-- Backfill: every framework item and assessment item counts towards its own domain.
UPDATE "quality_statements" SET "domains" = ARRAY["domain"] WHERE cardinality("domains") = 0;
UPDATE "kloes" SET "domains" = ARRAY["domain"] WHERE cardinality("domains") = 0;
UPDATE "cqc_assessment_items" SET "domains" = ARRAY["domain"] WHERE cardinality("domains") = 0;
UPDATE "cqc_assessment_items" SET "evidence_requirements" = NULL;

-- Backfill: each assessment's framework list starts with the framework it was made from.
UPDATE "cqc_assessments" SET "framework_ids" = ARRAY["framework_id"] WHERE cardinality("framework_ids") = 0;

-- Ratings chosen by hand before points scoring existed are kept, and marked as chosen by a person.
UPDATE "cqc_assessment_items"
SET "rating_overridden" = true, "override_reason" = 'Rated by hand before points scoring was introduced.'
WHERE "rating" IS NOT NULL;

-- A framework that holds only KLOEs keeps them in the KLOE list.
UPDATE "assessment_frameworks" f SET "item_kind" = 'KLOE', "item_label" = 'KLOE'
WHERE EXISTS (SELECT 1 FROM "kloes" k WHERE k."framework_id" = f."id")
  AND NOT EXISTS (SELECT 1 FROM "quality_statements" q WHERE q."framework_id" = f."id");
UPDATE "assessment_frameworks" SET "item_label" = 'Quality statement' WHERE "item_kind" = 'STATEMENT' AND "item_label" = 'Statement';

-- The two CQC frameworks are provided by GrowthPlug Care.
UPDATE "assessment_frameworks" SET "is_platform" = true, "platform_key" = 'cqc-quality-statements' WHERE "name" = 'CQC single assessment framework';
UPDATE "assessment_frameworks" SET "name" = 'CQC key lines of enquiry'
WHERE "name" = 'CQC key lines of enquiry (adult social care)'
  AND NOT EXISTS (SELECT 1 FROM "assessment_frameworks" other WHERE other."organisation_id" = "assessment_frameworks"."organisation_id" AND other."name" = 'CQC key lines of enquiry');
UPDATE "assessment_frameworks" SET "is_platform" = true, "platform_key" = 'cqc-kloes' WHERE "name" = 'CQC key lines of enquiry';
