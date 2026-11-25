-- CreateEnum
CREATE TYPE "incident_kind" AS ENUM ('INCIDENT', 'NEAR_MISS', 'ACCIDENT', 'HAZARD');

-- CreateEnum
CREATE TYPE "incident_status" AS ENUM ('REPORTED', 'TRIAGE', 'INVESTIGATION', 'REVIEW', 'ACTION_MANAGEMENT', 'CLOSED');

-- CreateEnum
CREATE TYPE "safeguarding_status" AS ENUM ('RAISED', 'ASSESSMENT', 'INVESTIGATION', 'FOLLOW_UP', 'CLOSED');

-- CreateEnum
CREATE TYPE "safeguarding_referral_status" AS ENUM ('NOT_REQUIRED', 'PENDING', 'REFERRED', 'ACKNOWLEDGED', 'OUTCOME_RECEIVED');

-- CreateEnum
CREATE TYPE "risk_status" AS ENUM ('OPEN', 'MITIGATING', 'ACCEPTED', 'CLOSED');

-- CreateEnum
CREATE TYPE "control_effectiveness" AS ENUM ('NONE', 'WEAK', 'PARTIAL', 'STRONG');

-- CreateEnum
CREATE TYPE "complaint_status" AS ENUM ('RECEIVED', 'ACKNOWLEDGED', 'ASSIGNED', 'INVESTIGATION', 'RESPONSE', 'RESOLVED', 'CLOSED');

-- CreateEnum
CREATE TYPE "complaint_outcome" AS ENUM ('UPHELD', 'PARTIALLY_UPHELD', 'NOT_UPHELD', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "communication_direction" AS ENUM ('INBOUND', 'OUTBOUND');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "corrective_action_source" ADD VALUE 'INCIDENT';
ALTER TYPE "corrective_action_source" ADD VALUE 'SAFEGUARDING';
ALTER TYPE "corrective_action_source" ADD VALUE 'RISK';
ALTER TYPE "corrective_action_source" ADD VALUE 'COMPLAINT';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "task_type" ADD VALUE 'INCIDENT';
ALTER TYPE "task_type" ADD VALUE 'SAFEGUARDING';
ALTER TYPE "task_type" ADD VALUE 'RISK';
ALTER TYPE "task_type" ADD VALUE 'COMPLAINT';

-- CreateTable
CREATE TABLE "incident_categories" (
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

    CONSTRAINT "incident_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "incident_escalation_rules" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "minimum_severity" "risk_level" NOT NULL DEFAULT 'CRITICAL',
    "category_id" TEXT,
    "notify_home_manager" BOOLEAN NOT NULL DEFAULT true,
    "notify_user_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "require_external_review" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "incident_escalation_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "incidents" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "kind" "incident_kind" NOT NULL DEFAULT 'INCIDENT',
    "category_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "incident_at" TIMESTAMP(3) NOT NULL,
    "reported_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "location" TEXT,
    "description" TEXT NOT NULL,
    "people_involved" JSONB NOT NULL DEFAULT '[]',
    "witnesses" JSONB NOT NULL DEFAULT '[]',
    "immediate_actions" TEXT,
    "injury_details" TEXT,
    "potential_consequences" TEXT,
    "severity" "risk_level" NOT NULL DEFAULT 'MEDIUM',
    "reporter_id" TEXT NOT NULL,
    "investigator_id" TEXT,
    "status" "incident_status" NOT NULL DEFAULT 'REPORTED',
    "investigation_findings" TEXT,
    "root_cause" TEXT,
    "lessons_learned" TEXT,
    "external_notifications" JSONB NOT NULL DEFAULT '[]',
    "escalated_at" TIMESTAMP(3),
    "closed_at" TIMESTAMP(3),
    "closed_by_id" TEXT,
    "closure_comments" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "incidents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "safeguarding_cases" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "concern_category" TEXT NOT NULL,
    "individual_name" TEXT NOT NULL,
    "individual_reference" TEXT,
    "raised_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "occurred_at" TIMESTAMP(3),
    "description" TEXT NOT NULL,
    "protective_actions" TEXT,
    "is_confidential" BOOLEAN NOT NULL DEFAULT false,
    "reporter_id" TEXT NOT NULL,
    "lead_id" TEXT,
    "status" "safeguarding_status" NOT NULL DEFAULT 'RAISED',
    "severity" "risk_level" NOT NULL DEFAULT 'MEDIUM',
    "risk_assessment" TEXT,
    "referral_status" "safeguarding_referral_status" NOT NULL DEFAULT 'NOT_REQUIRED',
    "referral_agency" TEXT,
    "referral_reference" TEXT,
    "referral_date" TIMESTAMP(3),
    "referral_notes" TEXT,
    "investigation_notes" TEXT,
    "outcome" TEXT,
    "follow_up_actions" TEXT,
    "review_date" TIMESTAMP(3),
    "closed_at" TIMESTAMP(3),
    "closed_by_id" TEXT,
    "closure_comments" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "safeguarding_cases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "safeguarding_access_entries" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "case_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "user_name" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "detail" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "safeguarding_access_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "risk_scoring_models" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "likelihood_labels" TEXT[],
    "impact_labels" TEXT[],
    "band_thresholds" JSONB NOT NULL,
    "control_reductions" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "risk_scoring_models_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "risks" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "owner_id" TEXT NOT NULL,
    "identified_at" TIMESTAMP(3) NOT NULL,
    "likelihood" INTEGER NOT NULL,
    "impact" INTEGER NOT NULL,
    "inherent_score" INTEGER NOT NULL,
    "existing_controls" TEXT,
    "control_effectiveness" "control_effectiveness" NOT NULL DEFAULT 'NONE',
    "residual_score" INTEGER NOT NULL,
    "mitigation_plan" TEXT,
    "action_owner_id" TEXT,
    "review_date" TIMESTAMP(3) NOT NULL,
    "status" "risk_status" NOT NULL DEFAULT 'OPEN',
    "closed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "risks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "complaints" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "received_at" TIMESTAMP(3) NOT NULL,
    "complainant_name" TEXT NOT NULL,
    "complainant_email" TEXT,
    "complainant_phone" TEXT,
    "relationship_to_resident" TEXT,
    "resident_name" TEXT,
    "description" TEXT NOT NULL,
    "desired_outcome" TEXT,
    "handler_id" TEXT,
    "status" "complaint_status" NOT NULL DEFAULT 'RECEIVED',
    "acknowledgement_due" TIMESTAMP(3) NOT NULL,
    "acknowledged_at" TIMESTAMP(3),
    "response_deadline" TIMESTAMP(3) NOT NULL,
    "investigation_details" TEXT,
    "response_sent_at" TIMESTAMP(3),
    "resolution" TEXT,
    "outcome" "complaint_outcome",
    "closed_at" TIMESTAMP(3),
    "satisfaction_rating" INTEGER,
    "satisfaction_comments" TEXT,
    "reopen_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "complaints_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "complaint_communications" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "complaint_id" TEXT NOT NULL,
    "direction" "communication_direction" NOT NULL,
    "channel" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "occurred_at" TIMESTAMP(3) NOT NULL,
    "recorded_by_id" TEXT NOT NULL,
    "recorded_by_name" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "complaint_communications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "incident_categories_organisation_id_name_key" ON "incident_categories"("organisation_id", "name");

-- CreateIndex
CREATE INDEX "incident_escalation_rules_organisation_id_is_active_idx" ON "incident_escalation_rules"("organisation_id", "is_active");

-- CreateIndex
CREATE INDEX "incidents_organisation_id_care_home_id_status_idx" ON "incidents"("organisation_id", "care_home_id", "status");

-- CreateIndex
CREATE INDEX "incidents_investigator_id_status_idx" ON "incidents"("investigator_id", "status");

-- CreateIndex
CREATE INDEX "incidents_incident_at_idx" ON "incidents"("incident_at");

-- CreateIndex
CREATE UNIQUE INDEX "incidents_organisation_id_reference_key" ON "incidents"("organisation_id", "reference");

-- CreateIndex
CREATE INDEX "safeguarding_cases_organisation_id_care_home_id_status_idx" ON "safeguarding_cases"("organisation_id", "care_home_id", "status");

-- CreateIndex
CREATE INDEX "safeguarding_cases_lead_id_status_idx" ON "safeguarding_cases"("lead_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "safeguarding_cases_organisation_id_reference_key" ON "safeguarding_cases"("organisation_id", "reference");

-- CreateIndex
CREATE INDEX "safeguarding_access_entries_case_id_created_at_idx" ON "safeguarding_access_entries"("case_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "risk_scoring_models_organisation_id_key" ON "risk_scoring_models"("organisation_id");

-- CreateIndex
CREATE INDEX "risks_organisation_id_care_home_id_status_idx" ON "risks"("organisation_id", "care_home_id", "status");

-- CreateIndex
CREATE INDEX "risks_review_date_idx" ON "risks"("review_date");

-- CreateIndex
CREATE UNIQUE INDEX "risks_organisation_id_reference_key" ON "risks"("organisation_id", "reference");

-- CreateIndex
CREATE INDEX "complaints_organisation_id_care_home_id_status_idx" ON "complaints"("organisation_id", "care_home_id", "status");

-- CreateIndex
CREATE INDEX "complaints_handler_id_status_idx" ON "complaints"("handler_id", "status");

-- CreateIndex
CREATE INDEX "complaints_response_deadline_idx" ON "complaints"("response_deadline");

-- CreateIndex
CREATE UNIQUE INDEX "complaints_organisation_id_reference_key" ON "complaints"("organisation_id", "reference");

-- CreateIndex
CREATE INDEX "complaint_communications_complaint_id_occurred_at_idx" ON "complaint_communications"("complaint_id", "occurred_at");

-- AddForeignKey
ALTER TABLE "incidents" ADD CONSTRAINT "incidents_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incidents" ADD CONSTRAINT "incidents_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "incident_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incidents" ADD CONSTRAINT "incidents_reporter_id_fkey" FOREIGN KEY ("reporter_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incidents" ADD CONSTRAINT "incidents_investigator_id_fkey" FOREIGN KEY ("investigator_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "safeguarding_cases" ADD CONSTRAINT "safeguarding_cases_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "safeguarding_cases" ADD CONSTRAINT "safeguarding_cases_reporter_id_fkey" FOREIGN KEY ("reporter_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "safeguarding_cases" ADD CONSTRAINT "safeguarding_cases_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "safeguarding_access_entries" ADD CONSTRAINT "safeguarding_access_entries_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "safeguarding_cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "risks" ADD CONSTRAINT "risks_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "risks" ADD CONSTRAINT "risks_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "risks" ADD CONSTRAINT "risks_action_owner_id_fkey" FOREIGN KEY ("action_owner_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_handler_id_fkey" FOREIGN KEY ("handler_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_communications" ADD CONSTRAINT "complaint_communications_complaint_id_fkey" FOREIGN KEY ("complaint_id") REFERENCES "complaints"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Grant the Phase 3 permissions to the built-in roles of existing organisations.
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['incident:view', 'incident:export', 'risk:view', 'risk:export', 'complaint:view', 'complaint:export']::text[])) WHERE "key" = 'group_management' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['incident:view', 'incident:create', 'incident:edit', 'incident:assign', 'incident:close', 'incident:export', 'risk:view', 'risk:create', 'risk:edit', 'risk:assign', 'risk:close', 'risk:export', 'complaint:view', 'complaint:create', 'complaint:edit', 'complaint:assign', 'complaint:close', 'complaint:export', 'safeguarding:create']::text[])) WHERE "key" = 'regional_manager' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['incident:view', 'incident:create', 'incident:edit', 'incident:assign', 'incident:close', 'incident:export', 'incident:configure', 'risk:view', 'risk:create', 'risk:edit', 'risk:assign', 'risk:close', 'risk:export', 'risk:configure', 'complaint:view', 'complaint:create', 'complaint:edit', 'complaint:assign', 'complaint:close', 'complaint:export', 'complaint:configure', 'safeguarding:create']::text[])) WHERE "key" = 'compliance_manager' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['incident:view', 'incident:close', 'incident:export', 'risk:view', 'risk:edit', 'risk:export', 'complaint:view', 'complaint:close', 'complaint:export', 'safeguarding:create']::text[])) WHERE "key" = 'quality_assurance_manager' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['incident:view', 'incident:create', 'incident:edit', 'incident:assign', 'incident:close', 'risk:view', 'risk:create', 'risk:edit', 'risk:assign', 'complaint:view', 'complaint:create', 'complaint:edit', 'complaint:assign', 'complaint:close', 'safeguarding:create']::text[])) WHERE "key" = 'care_home_manager' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['incident:view', 'incident:create', 'incident:edit', 'risk:view', 'risk:create', 'complaint:view', 'complaint:create', 'complaint:edit', 'safeguarding:create']::text[])) WHERE "key" = 'deputy_home_manager' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['incident:view', 'incident:create', 'incident:edit', 'risk:view', 'risk:create', 'risk:edit', 'complaint:view', 'safeguarding:create']::text[])) WHERE "key" = 'compliance_officer' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['incident:view', 'incident:create', 'complaint:create', 'safeguarding:create']::text[])) WHERE "key" = 'department_manager' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['incident:create', 'complaint:create', 'safeguarding:create']::text[])) WHERE "key" = 'staff_member' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['incident:create', 'safeguarding:create']::text[])) WHERE "key" = 'auditor' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['incident:view', 'risk:view', 'complaint:view']::text[])) WHERE "key" = 'read_only_reviewer' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['incident:view', 'incident:create', 'incident:edit', 'incident:assign', 'incident:close', 'incident:export', 'incident:configure', 'safeguarding:view', 'safeguarding:create', 'safeguarding:edit', 'safeguarding:assign', 'safeguarding:close', 'safeguarding:export', 'safeguarding:configure', 'risk:view', 'risk:create', 'risk:edit', 'risk:assign', 'risk:close', 'risk:export', 'risk:configure', 'complaint:view', 'complaint:create', 'complaint:edit', 'complaint:assign', 'complaint:close', 'complaint:export', 'complaint:configure']::text[])) WHERE "key" = 'organisation_administrator' AND "is_system" = true;

-- Safeguarding Lead role for existing organisations.
INSERT INTO "roles" ("id", "organisation_id", "key", "name", "description", "is_system", "permissions", "updated_at")
SELECT gen_random_uuid()::text, "id", 'safeguarding_lead', 'Safeguarding Lead', 'Handles safeguarding concerns. The only built-in role that can read safeguarding cases.', true, ARRAY['safeguarding:view', 'safeguarding:create', 'safeguarding:edit', 'safeguarding:assign', 'safeguarding:close', 'safeguarding:export', 'safeguarding:configure', 'incident:view', 'incident:create', 'incident:edit', 'incident:assign', 'incident:close', 'incident:export', 'complaint:view', 'complaint:create', 'correctiveAction:view', 'correctiveAction:create', 'correctiveAction:edit', 'correctiveAction:assign', 'correctiveAction:verify', 'correctiveAction:close', 'evidence:view', 'evidence:create', 'evidence:edit', 'evidence:verify', 'task:view', 'task:create', 'task:edit', 'task:assign', 'task:close', 'dashboard:view', 'careHome:view', 'user:view']::text[], CURRENT_TIMESTAMP FROM "organisations"
ON CONFLICT ("organisation_id", "key") DO NOTHING;
