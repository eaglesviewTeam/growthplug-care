-- CreateEnum
CREATE TYPE "document_kind" AS ENUM ('POLICY', 'PROCEDURE', 'CERTIFICATE', 'FORM', 'GUIDANCE', 'OTHER');

-- CreateEnum
CREATE TYPE "document_status" AS ENUM ('DRAFT', 'SUBMITTED', 'APPROVED', 'PUBLISHED', 'REVIEW_DUE', 'SUPERSEDED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "document_confidentiality" AS ENUM ('GENERAL', 'RESTRICTED', 'CONFIDENTIAL');

-- CreateEnum
CREATE TYPE "acknowledgement_status" AS ENUM ('PENDING', 'ACKNOWLEDGED', 'SUPERSEDED', 'WAIVED');

-- CreateEnum
CREATE TYPE "staff_review_type" AS ENUM ('SUPERVISION', 'APPRAISAL');

-- CreateEnum
CREATE TYPE "training_source" AS ENUM ('MANUAL', 'BUDLEARN', 'IMPORT');

-- CreateEnum
CREATE TYPE "import_entity" AS ENUM ('REGIONS', 'CARE_HOMES', 'USERS', 'COMPLIANCE', 'AUDIT_TEMPLATES', 'ACTIONS', 'RISKS', 'INCIDENTS', 'COMPLAINTS', 'DOCUMENTS', 'TRAINING');

-- CreateEnum
CREATE TYPE "import_status" AS ENUM ('UPLOADED', 'VALIDATED', 'STAGED', 'APPROVED', 'IMPORTED', 'REJECTED', 'FAILED');

-- CreateEnum
CREATE TYPE "import_row_status" AS ENUM ('VALID', 'INVALID', 'IMPORTED', 'SKIPPED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "task_type" ADD VALUE 'DOCUMENT';
ALTER TYPE "task_type" ADD VALUE 'TRAINING';

-- CreateTable
CREATE TABLE "document_categories" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "document_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "documents" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT,
    "reference" TEXT NOT NULL,
    "kind" "document_kind" NOT NULL DEFAULT 'POLICY',
    "category_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "owner_id" TEXT NOT NULL,
    "confidentiality" "document_confidentiality" NOT NULL DEFAULT 'GENERAL',
    "status" "document_status" NOT NULL DEFAULT 'DRAFT',
    "current_version_id" TEXT,
    "review_frequency_months" INTEGER,
    "requires_acknowledgement" BOOLEAN NOT NULL DEFAULT false,
    "audience" JSONB NOT NULL DEFAULT '{}',
    "acknowledgement_due_days" INTEGER NOT NULL DEFAULT 14,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "document_versions" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "document_id" TEXT NOT NULL,
    "version_number" INTEGER NOT NULL,
    "version_label" TEXT NOT NULL,
    "status" "document_status" NOT NULL DEFAULT 'DRAFT',
    "change_summary" TEXT,
    "evidence_id" TEXT,
    "file_name" TEXT,
    "mime_type" TEXT,
    "extracted_text" TEXT,
    "effective_date" TIMESTAMP(3),
    "review_date" TIMESTAMP(3),
    "expiry_date" TIMESTAMP(3),
    "submitted_by_id" TEXT,
    "submitted_at" TIMESTAMP(3),
    "approved_by_id" TEXT,
    "approved_at" TIMESTAMP(3),
    "decision_comments" TEXT,
    "published_by_id" TEXT,
    "published_at" TIMESTAMP(3),
    "superseded_at" TIMESTAMP(3),
    "created_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "document_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "document_acknowledgements" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "document_id" TEXT NOT NULL,
    "version_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "care_home_id" TEXT,
    "status" "acknowledgement_status" NOT NULL DEFAULT 'PENDING',
    "due_date" TIMESTAMP(3) NOT NULL,
    "opened_at" TIMESTAMP(3),
    "acknowledged_at" TIMESTAMP(3),
    "last_reminder_at" TIMESTAMP(3),
    "escalated_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "document_acknowledgements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "document_downloads" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "document_id" TEXT NOT NULL,
    "version_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "user_name" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "document_downloads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "training_courses" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT,
    "validity_months" INTEGER,
    "is_mandatory" BOOLEAN NOT NULL DEFAULT true,
    "audience" JSONB NOT NULL DEFAULT '{}',
    "source" "training_source" NOT NULL DEFAULT 'MANUAL',
    "external_code" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "training_courses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "training_records" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "course_id" TEXT NOT NULL,
    "completed_at" TIMESTAMP(3) NOT NULL,
    "expires_at" TIMESTAMP(3),
    "score" INTEGER,
    "certificate_evidence_id" TEXT,
    "external_reference" TEXT,
    "source" "training_source" NOT NULL DEFAULT 'MANUAL',
    "recorded_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "training_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_qualifications" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "awarding_body" TEXT,
    "awarded_at" TIMESTAMP(3),
    "evidence_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "staff_qualifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_registrations" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "registration_number" TEXT NOT NULL,
    "registered_at" TIMESTAMP(3),
    "expires_at" TIMESTAMP(3),
    "last_checked_at" TIMESTAMP(3),
    "evidence_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "staff_registrations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_competencies" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "competency" TEXT NOT NULL,
    "assessed_at" TIMESTAMP(3) NOT NULL,
    "assessor_id" TEXT,
    "is_competent" BOOLEAN NOT NULL DEFAULT true,
    "next_due_at" TIMESTAMP(3),
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "staff_competencies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_reviews" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "type" "staff_review_type" NOT NULL,
    "occurred_at" TIMESTAMP(3) NOT NULL,
    "next_due_at" TIMESTAMP(3),
    "conducted_by_id" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "staff_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_preferences" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "in_app" BOOLEAN NOT NULL DEFAULT true,
    "email" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "notification_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "escalation_rules" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "trigger" TEXT NOT NULL,
    "after_days" INTEGER NOT NULL DEFAULT 7,
    "notify_home_manager" BOOLEAN NOT NULL DEFAULT true,
    "notify_regional_manager" BOOLEAN NOT NULL DEFAULT false,
    "notify_user_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "escalation_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assistant_interactions" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "references" JSONB NOT NULL DEFAULT '[]',
    "provider" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assistant_interactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "import_batches" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "entity" "import_entity" NOT NULL,
    "file_name" TEXT NOT NULL,
    "status" "import_status" NOT NULL DEFAULT 'UPLOADED',
    "mapping" JSONB NOT NULL DEFAULT '{}',
    "total_rows" INTEGER NOT NULL DEFAULT 0,
    "valid_rows" INTEGER NOT NULL DEFAULT 0,
    "invalid_rows" INTEGER NOT NULL DEFAULT 0,
    "imported_rows" INTEGER NOT NULL DEFAULT 0,
    "uploaded_by_id" TEXT NOT NULL,
    "approved_by_id" TEXT,
    "approved_at" TIMESTAMP(3),
    "imported_at" TIMESTAMP(3),
    "sign_off_notes" TEXT,
    "expected_total" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "import_batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "import_rows" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "batch_id" TEXT NOT NULL,
    "row_number" INTEGER NOT NULL,
    "raw" JSONB NOT NULL,
    "status" "import_row_status" NOT NULL DEFAULT 'VALID',
    "errors" JSONB NOT NULL DEFAULT '[]',
    "created_entity_id" TEXT,

    CONSTRAINT "import_rows_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "document_categories_organisation_id_name_key" ON "document_categories"("organisation_id", "name");

-- CreateIndex
CREATE INDEX "documents_organisation_id_status_idx" ON "documents"("organisation_id", "status");

-- CreateIndex
CREATE INDEX "documents_organisation_id_care_home_id_idx" ON "documents"("organisation_id", "care_home_id");

-- CreateIndex
CREATE UNIQUE INDEX "documents_organisation_id_reference_key" ON "documents"("organisation_id", "reference");

-- CreateIndex
CREATE INDEX "document_versions_organisation_id_status_idx" ON "document_versions"("organisation_id", "status");

-- CreateIndex
CREATE INDEX "document_versions_review_date_idx" ON "document_versions"("review_date");

-- CreateIndex
CREATE UNIQUE INDEX "document_versions_document_id_version_number_key" ON "document_versions"("document_id", "version_number");

-- CreateIndex
CREATE INDEX "document_acknowledgements_organisation_id_status_due_date_idx" ON "document_acknowledgements"("organisation_id", "status", "due_date");

-- CreateIndex
CREATE INDEX "document_acknowledgements_user_id_status_idx" ON "document_acknowledgements"("user_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "document_acknowledgements_version_id_user_id_key" ON "document_acknowledgements"("version_id", "user_id");

-- CreateIndex
CREATE INDEX "document_downloads_document_id_created_at_idx" ON "document_downloads"("document_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "training_courses_organisation_id_code_key" ON "training_courses"("organisation_id", "code");

-- CreateIndex
CREATE INDEX "training_records_organisation_id_user_id_course_id_idx" ON "training_records"("organisation_id", "user_id", "course_id");

-- CreateIndex
CREATE INDEX "training_records_expires_at_idx" ON "training_records"("expires_at");

-- CreateIndex
CREATE INDEX "staff_qualifications_organisation_id_user_id_idx" ON "staff_qualifications"("organisation_id", "user_id");

-- CreateIndex
CREATE INDEX "staff_registrations_organisation_id_user_id_idx" ON "staff_registrations"("organisation_id", "user_id");

-- CreateIndex
CREATE INDEX "staff_registrations_expires_at_idx" ON "staff_registrations"("expires_at");

-- CreateIndex
CREATE INDEX "staff_competencies_organisation_id_user_id_idx" ON "staff_competencies"("organisation_id", "user_id");

-- CreateIndex
CREATE INDEX "staff_competencies_next_due_at_idx" ON "staff_competencies"("next_due_at");

-- CreateIndex
CREATE INDEX "staff_reviews_organisation_id_user_id_type_idx" ON "staff_reviews"("organisation_id", "user_id", "type");

-- CreateIndex
CREATE INDEX "staff_reviews_next_due_at_idx" ON "staff_reviews"("next_due_at");

-- CreateIndex
CREATE UNIQUE INDEX "notification_preferences_user_id_category_key" ON "notification_preferences"("user_id", "category");

-- CreateIndex
CREATE INDEX "escalation_rules_organisation_id_trigger_is_active_idx" ON "escalation_rules"("organisation_id", "trigger", "is_active");

-- CreateIndex
CREATE INDEX "assistant_interactions_organisation_id_user_id_created_at_idx" ON "assistant_interactions"("organisation_id", "user_id", "created_at");

-- CreateIndex
CREATE INDEX "import_batches_organisation_id_status_idx" ON "import_batches"("organisation_id", "status");

-- CreateIndex
CREATE INDEX "import_rows_batch_id_status_idx" ON "import_rows"("batch_id", "status");

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "document_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_versions" ADD CONSTRAINT "document_versions_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_acknowledgements" ADD CONSTRAINT "document_acknowledgements_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "document_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_acknowledgements" ADD CONSTRAINT "document_acknowledgements_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_downloads" ADD CONSTRAINT "document_downloads_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "document_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "training_records" ADD CONSTRAINT "training_records_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "training_records" ADD CONSTRAINT "training_records_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "training_courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_qualifications" ADD CONSTRAINT "staff_qualifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_registrations" ADD CONSTRAINT "staff_registrations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_competencies" ADD CONSTRAINT "staff_competencies_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_reviews" ADD CONSTRAINT "staff_reviews_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_preferences" ADD CONSTRAINT "notification_preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "import_rows" ADD CONSTRAINT "import_rows_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "import_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Grant the Phase 4 to 6 permissions to the built-in roles of existing organisations.
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['document:view', 'document:export', 'workforce:view', 'workforce:export', 'assistant:view']::text[])) WHERE "key" = 'group_management' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['document:view', 'document:create', 'document:edit', 'document:submit', 'document:export', 'workforce:view', 'workforce:create', 'workforce:edit', 'workforce:assign', 'workforce:export', 'assistant:view']::text[])) WHERE "key" = 'regional_manager' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['document:view', 'document:create', 'document:edit', 'document:archive', 'document:submit', 'document:approve', 'document:reject', 'document:publish', 'document:export', 'document:configure', 'workforce:view', 'workforce:create', 'workforce:edit', 'workforce:assign', 'workforce:export', 'workforce:configure', 'assistant:view', 'dataImport:view']::text[])) WHERE "key" = 'compliance_manager' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['document:view', 'document:approve', 'document:reject', 'document:publish', 'document:export', 'workforce:view', 'workforce:export', 'assistant:view']::text[])) WHERE "key" = 'quality_assurance_manager' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['document:view', 'document:create', 'document:edit', 'document:submit', 'workforce:view', 'workforce:create', 'workforce:edit', 'workforce:assign', 'assistant:view']::text[])) WHERE "key" = 'care_home_manager' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['document:view', 'workforce:view', 'workforce:create', 'workforce:edit']::text[])) WHERE "key" = 'deputy_home_manager' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['document:view', 'document:create', 'document:edit', 'document:submit', 'workforce:view', 'workforce:edit', 'assistant:view']::text[])) WHERE "key" = 'compliance_officer' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['document:view', 'workforce:view']::text[])) WHERE "key" = 'department_manager' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['document:view']::text[])) WHERE "key" = 'staff_member' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['document:view']::text[])) WHERE "key" = 'auditor' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['document:view', 'workforce:view', 'assistant:view']::text[])) WHERE "key" = 'read_only_reviewer' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['document:view', 'document:create', 'document:edit', 'document:archive', 'document:submit', 'document:approve', 'document:reject', 'document:publish', 'document:export', 'document:configure', 'workforce:view', 'workforce:create', 'workforce:edit', 'workforce:assign', 'workforce:export', 'workforce:configure', 'assistant:view', 'dataImport:view', 'dataImport:create', 'dataImport:approve', 'dataImport:configure']::text[])) WHERE "key" = 'organisation_administrator' AND "is_system" = true;
