
-- CreateEnum
CREATE TYPE "audit_template_status" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "audit_status" AS ENUM ('SCHEDULED', 'IN_PROGRESS', 'SUBMITTED', 'APPROVED', 'RETURNED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "audit_answer_type" AS ENUM ('YES_NO', 'COMPLIANT_NON_COMPLIANT', 'PASS_FAIL', 'YES_NO_NA', 'SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'NUMBER', 'TEXT', 'DATE', 'FILE');

-- CreateEnum
CREATE TYPE "audit_result" AS ENUM ('PASS', 'FAIL');

-- AlterEnum
ALTER TYPE "task_type" ADD VALUE 'AUDIT';

-- CreateTable
CREATE TABLE "audit_templates" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "status" "audit_template_status" NOT NULL DEFAULT 'DRAFT',
    "pass_mark" INTEGER NOT NULL DEFAULT 80,
    "service_type" TEXT,
    "effective_date" TIMESTAMP(3),
    "review_date" TIMESTAMP(3),
    "published_at" TIMESTAMP(3),
    "published_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "audit_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_sections" (
    "id" TEXT NOT NULL,
    "template_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_sections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_questions" (
    "id" TEXT NOT NULL,
    "template_id" TEXT NOT NULL,
    "section_id" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "guidance" TEXT,
    "answer_type" "audit_answer_type" NOT NULL,
    "required" BOOLEAN NOT NULL DEFAULT true,
    "weight" INTEGER NOT NULL DEFAULT 1,
    "is_critical" BOOLEAN NOT NULL DEFAULT false,
    "evidence_required" BOOLEAN NOT NULL DEFAULT false,
    "comment_required_on_fail" BOOLEAN NOT NULL DEFAULT true,
    "triggers_finding" BOOLEAN NOT NULL DEFAULT true,
    "options" JSONB,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "audit_questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audits" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "template_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "auditor_id" TEXT NOT NULL,
    "lead_id" TEXT,
    "scheduled_date" TIMESTAMP(3) NOT NULL,
    "due_date" TIMESTAMP(3) NOT NULL,
    "frequency" "compliance_frequency" NOT NULL DEFAULT 'AD_HOC',
    "priority" "risk_level" NOT NULL DEFAULT 'MEDIUM',
    "scope" TEXT,
    "instructions" TEXT,
    "status" "audit_status" NOT NULL DEFAULT 'SCHEDULED',
    "started_at" TIMESTAMP(3),
    "submitted_at" TIMESTAMP(3),
    "score" INTEGER,
    "result" "audit_result",
    "critical_failures" INTEGER NOT NULL DEFAULT 0,
    "approved_by_id" TEXT,
    "approved_at" TIMESTAMP(3),
    "decision_comments" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "audits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_answers" (
    "id" TEXT NOT NULL,
    "audit_id" TEXT NOT NULL,
    "question_id" TEXT NOT NULL,
    "value" TEXT,
    "score" DOUBLE PRECISION,
    "comment" TEXT,
    "evidence_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "audit_answers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_findings" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "audit_id" TEXT NOT NULL,
    "question_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "severity" "risk_level" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_findings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "audit_templates_organisation_id_status_idx" ON "audit_templates"("organisation_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "audit_templates_organisation_id_code_version_key" ON "audit_templates"("organisation_id", "code", "version");

-- CreateIndex
CREATE INDEX "audit_sections_template_id_idx" ON "audit_sections"("template_id");

-- CreateIndex
CREATE INDEX "audit_questions_template_id_idx" ON "audit_questions"("template_id");

-- CreateIndex
CREATE INDEX "audits_organisation_id_care_home_id_status_idx" ON "audits"("organisation_id", "care_home_id", "status");

-- CreateIndex
CREATE INDEX "audits_auditor_id_status_idx" ON "audits"("auditor_id", "status");

-- CreateIndex
CREATE INDEX "audits_due_date_idx" ON "audits"("due_date");

-- CreateIndex
CREATE UNIQUE INDEX "audits_organisation_id_reference_key" ON "audits"("organisation_id", "reference");

-- CreateIndex
CREATE UNIQUE INDEX "audit_answers_audit_id_question_id_key" ON "audit_answers"("audit_id", "question_id");

-- CreateIndex
CREATE INDEX "audit_findings_audit_id_idx" ON "audit_findings"("audit_id");

-- CreateIndex
CREATE INDEX "audit_findings_organisation_id_care_home_id_severity_idx" ON "audit_findings"("organisation_id", "care_home_id", "severity");

-- CreateIndex
CREATE UNIQUE INDEX "audit_findings_organisation_id_reference_key" ON "audit_findings"("organisation_id", "reference");

-- AddForeignKey
ALTER TABLE "compliance_reviews" ADD CONSTRAINT "compliance_reviews_reviewer_id_fkey" FOREIGN KEY ("reviewer_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_templates" ADD CONSTRAINT "audit_templates_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_sections" ADD CONSTRAINT "audit_sections_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "audit_templates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_questions" ADD CONSTRAINT "audit_questions_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "audit_templates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_questions" ADD CONSTRAINT "audit_questions_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "audit_sections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audits" ADD CONSTRAINT "audits_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "audit_templates"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audits" ADD CONSTRAINT "audits_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audits" ADD CONSTRAINT "audits_auditor_id_fkey" FOREIGN KEY ("auditor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_answers" ADD CONSTRAINT "audit_answers_audit_id_fkey" FOREIGN KEY ("audit_id") REFERENCES "audits"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_answers" ADD CONSTRAINT "audit_answers_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "audit_questions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_findings" ADD CONSTRAINT "audit_findings_audit_id_fkey" FOREIGN KEY ("audit_id") REFERENCES "audits"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Grant the new audit permissions to the built-in roles of existing organisations.
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['audit:view', 'audit:create', 'audit:edit', 'audit:archive', 'audit:submit', 'audit:assign', 'audit:approve', 'audit:reject', 'audit:export', 'audit:configure']::text[])) WHERE "key" = 'organisation_administrator' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['audit:view', 'audit:export']::text[])) WHERE "key" = 'group_management' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['audit:view', 'audit:create', 'audit:edit', 'audit:submit', 'audit:assign', 'audit:approve', 'audit:reject', 'audit:export']::text[])) WHERE "key" = 'regional_manager' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['audit:view', 'audit:create', 'audit:edit', 'audit:archive', 'audit:submit', 'audit:assign', 'audit:approve', 'audit:reject', 'audit:export', 'audit:configure']::text[])) WHERE "key" = 'compliance_manager' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['audit:view', 'audit:approve', 'audit:reject', 'audit:export', 'audit:configure']::text[])) WHERE "key" = 'quality_assurance_manager' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['audit:view', 'audit:create', 'audit:edit', 'audit:submit', 'audit:assign', 'audit:approve', 'audit:reject']::text[])) WHERE "key" = 'care_home_manager' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['audit:view', 'audit:create', 'audit:edit', 'audit:submit']::text[])) WHERE "key" = 'deputy_home_manager' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['audit:view', 'audit:edit', 'audit:submit']::text[])) WHERE "key" = 'compliance_officer' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['audit:view', 'audit:submit', 'evidence:create']::text[])) WHERE "key" = 'auditor' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['audit:view']::text[])) WHERE "key" = 'read_only_reviewer' AND "is_system" = true;
