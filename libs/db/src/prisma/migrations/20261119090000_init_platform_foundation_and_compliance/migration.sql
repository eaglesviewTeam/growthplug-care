

-- CreateEnum
CREATE TYPE "organisation_status" AS ENUM ('ACTIVE', 'SUSPENDED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "subscription_package" AS ENUM ('GOVERNANCE_COMPLIANCE', 'OPERATIONS', 'FULL_PLATFORM');

-- CreateEnum
CREATE TYPE "subscription_status" AS ENUM ('TRIAL', 'ACTIVE', 'PAST_DUE', 'CANCELLED');

-- CreateEnum
CREATE TYPE "record_status" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "home_operating_status" AS ENUM ('PRE_OPENING', 'OPEN', 'TEMPORARILY_CLOSED', 'CLOSED');

-- CreateEnum
CREATE TYPE "home_registration_status" AS ENUM ('PENDING', 'REGISTERED', 'SUSPENDED', 'DEREGISTERED');

-- CreateEnum
CREATE TYPE "account_status" AS ENUM ('INVITED', 'ACTIVE', 'DEACTIVATED');

-- CreateEnum
CREATE TYPE "employment_status" AS ENUM ('ACTIVE', 'ON_LEAVE', 'SUSPENDED', 'LEFT');

-- CreateEnum
CREATE TYPE "scope_type" AS ENUM ('ORGANISATION', 'REGION', 'CARE_HOME');

-- CreateEnum
CREATE TYPE "token_purpose" AS ENUM ('INVITATION', 'PASSWORD_RESET');

-- CreateEnum
CREATE TYPE "task_status" AS ENUM ('OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "task_type" AS ENUM ('COMPLIANCE_REVIEW', 'COMPLIANCE_APPROVAL', 'GENERAL');

-- CreateEnum
CREATE TYPE "risk_level" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateEnum
CREATE TYPE "compliance_status" AS ENUM ('NOT_ASSESSED', 'COMPLIANT', 'PARTIALLY_COMPLIANT', 'NON_COMPLIANT', 'UNDER_REVIEW', 'NOT_APPLICABLE', 'EXPIRED');

-- CreateEnum
CREATE TYPE "compliance_frequency" AS ENUM ('DAILY', 'WEEKLY', 'MONTHLY', 'QUARTERLY', 'ANNUALLY', 'AD_HOC');

-- CreateEnum
CREATE TYPE "compliance_source" AS ENUM ('CQC', 'LEGISLATION', 'INTERNAL_POLICY', 'CONTRACTUAL', 'OTHER');

-- CreateEnum
CREATE TYPE "applicability_level" AS ENUM ('ORGANISATION', 'REGION', 'CARE_HOME', 'DEPARTMENT');

-- CreateEnum
CREATE TYPE "approval_status" AS ENUM ('PENDING', 'APPROVED', 'RETURNED');

-- CreateEnum
CREATE TYPE "verification_status" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED');

-- CreateEnum
CREATE TYPE "activity_kind" AS ENUM ('COMMENT', 'STATUS_CHANGE', 'SYSTEM');

-- CreateTable
CREATE TABLE "platform_admins" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_login_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "platform_admins_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organisations" (
    "id" TEXT NOT NULL,
    "legal_name" TEXT NOT NULL,
    "trading_name" TEXT,
    "registration_number" TEXT,
    "provider_registration" TEXT,
    "registered_address" TEXT,
    "contact_email" TEXT NOT NULL,
    "contact_phone" TEXT,
    "website" TEXT,
    "logo_url" TEXT,
    "timezone" TEXT NOT NULL DEFAULT 'Europe/London',
    "default_language" TEXT NOT NULL DEFAULT 'en-GB',
    "subscription_package" "subscription_package" NOT NULL DEFAULT 'GOVERNANCE_COMPLIANCE',
    "subscription_status" "subscription_status" NOT NULL DEFAULT 'TRIAL',
    "enabled_modules" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" "organisation_status" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "organisations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "regions" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT,
    "manager_id" TEXT,
    "status" "record_status" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "regions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care_homes" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "region_id" TEXT,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "location_registration" TEXT,
    "registered_provider" TEXT,
    "home_manager_id" TEXT,
    "deputy_manager_id" TEXT,
    "address" TEXT,
    "postcode" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "home_type" TEXT,
    "service_type" TEXT,
    "registered_beds" INTEGER NOT NULL DEFAULT 0,
    "operational_beds" INTEGER NOT NULL DEFAULT 0,
    "current_occupancy" INTEGER NOT NULL DEFAULT 0,
    "registration_date" TIMESTAMP(3),
    "registration_status" "home_registration_status" NOT NULL DEFAULT 'PENDING',
    "opening_date" TIMESTAMP(3),
    "operating_status" "home_operating_status" NOT NULL DEFAULT 'OPEN',
    "logo_url" TEXT,
    "timezone" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "care_homes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "departments" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT,
    "manager_id" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "departments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "first_name" TEXT NOT NULL,
    "middle_name" TEXT,
    "last_name" TEXT NOT NULL,
    "display_name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "employee_id" TEXT,
    "job_title" TEXT,
    "department_id" TEXT,
    "reporting_manager_id" TEXT,
    "employment_status" "employment_status" NOT NULL DEFAULT 'ACTIVE',
    "account_status" "account_status" NOT NULL DEFAULT 'INVITED',
    "password_hash" TEXT,
    "must_change_password" BOOLEAN NOT NULL DEFAULT false,
    "profile_image_url" TEXT,
    "mfa_enabled" BOOLEAN NOT NULL DEFAULT false,
    "mfa_secret" TEXT,
    "mfa_pending_secret" TEXT,
    "failed_login_count" INTEGER NOT NULL DEFAULT 0,
    "locked_until" TIMESTAMP(3),
    "last_login_at" TIMESTAMP(3),
    "activated_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roles" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_system" BOOLEAN NOT NULL DEFAULT false,
    "permissions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_role_assignments" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "role_id" TEXT NOT NULL,
    "scope_type" "scope_type" NOT NULL,
    "region_id" TEXT,
    "care_home_id" TEXT,
    "read_only" BOOLEAN NOT NULL DEFAULT false,
    "expires_at" TIMESTAMP(3),
    "delegated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "user_role_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "access_tokens" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "purpose" "token_purpose" NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "used_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "access_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "user_agent" TEXT,
    "ip_address" TEXT,
    "last_seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reference_sequences" (
    "organisation_id" TEXT NOT NULL,
    "prefix" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "last_value" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reference_sequences_pkey" PRIMARY KEY ("organisation_id","prefix","year")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT,
    "actor_id" TEXT,
    "actor_name" TEXT,
    "action" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT,
    "care_home_id" TEXT,
    "metadata" JSONB,
    "ip_address" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activity_entries" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "kind" "activity_kind" NOT NULL DEFAULT 'COMMENT',
    "body" TEXT NOT NULL,
    "author_id" TEXT,
    "author_name" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activity_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tasks" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT,
    "reference" TEXT NOT NULL,
    "type" "task_type" NOT NULL DEFAULT 'GENERAL',
    "title" TEXT NOT NULL,
    "description" TEXT,
    "source_type" TEXT,
    "source_id" TEXT,
    "assignee_id" TEXT,
    "status" "task_status" NOT NULL DEFAULT 'OPEN',
    "due_date" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "last_reminder_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT,
    "link" TEXT,
    "read_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evidence" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT,
    "title" TEXT NOT NULL,
    "category" TEXT,
    "description" TEXT,
    "file_name" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "storage_key" TEXT NOT NULL,
    "linked_entity_type" TEXT,
    "linked_entity_id" TEXT,
    "uploaded_by_id" TEXT NOT NULL,
    "evidence_date" TIMESTAMP(3),
    "valid_from" TIMESTAMP(3),
    "expiry_date" TIMESTAMP(3),
    "verification_status" "verification_status" NOT NULL DEFAULT 'PENDING',
    "verified_by_id" TEXT,
    "verified_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "evidence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compliance_categories" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "compliance_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compliance_requirements" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "requirement_reference" TEXT,
    "category_id" TEXT NOT NULL,
    "description" TEXT,
    "source" "compliance_source" NOT NULL DEFAULT 'INTERNAL_POLICY',
    "source_reference" TEXT,
    "applicability" "applicability_level" NOT NULL DEFAULT 'CARE_HOME',
    "responsible_department_id" TEXT,
    "owner_id" TEXT,
    "frequency" "compliance_frequency" NOT NULL DEFAULT 'MONTHLY',
    "effective_date" TIMESTAMP(3) NOT NULL,
    "evidence_required" TEXT,
    "risk_level" "risk_level" NOT NULL DEFAULT 'MEDIUM',
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "compliance_requirements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compliance_assignments" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "requirement_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "owner_id" TEXT,
    "status" "compliance_status" NOT NULL DEFAULT 'NOT_ASSESSED',
    "last_reviewed_at" TIMESTAMP(3),
    "next_review_date" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "compliance_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compliance_reviews" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "assignment_id" TEXT NOT NULL,
    "requirement_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "review_date" TIMESTAMP(3) NOT NULL,
    "review_period" TEXT,
    "reviewer_id" TEXT NOT NULL,
    "previous_status" "compliance_status" NOT NULL,
    "new_status" "compliance_status" NOT NULL,
    "comments" TEXT,
    "risk_assessment" "risk_level",
    "outcome" TEXT,
    "approval_status" "approval_status" NOT NULL DEFAULT 'PENDING',
    "approved_by_id" TEXT,
    "approved_at" TIMESTAMP(3),
    "approval_comments" TEXT,
    "corrective_action_ref" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "compliance_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "platform_admins_email_key" ON "platform_admins"("email");

-- CreateIndex
CREATE INDEX "regions_organisation_id_idx" ON "regions"("organisation_id");

-- CreateIndex
CREATE UNIQUE INDEX "regions_organisation_id_code_key" ON "regions"("organisation_id", "code");

-- CreateIndex
CREATE INDEX "care_homes_organisation_id_region_id_idx" ON "care_homes"("organisation_id", "region_id");

-- CreateIndex
CREATE UNIQUE INDEX "care_homes_organisation_id_code_key" ON "care_homes"("organisation_id", "code");

-- CreateIndex
CREATE INDEX "departments_organisation_id_idx" ON "departments"("organisation_id");

-- CreateIndex
CREATE UNIQUE INDEX "departments_organisation_id_care_home_id_code_key" ON "departments"("organisation_id", "care_home_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_organisation_id_idx" ON "users"("organisation_id");

-- CreateIndex
CREATE UNIQUE INDEX "roles_organisation_id_key_key" ON "roles"("organisation_id", "key");

-- CreateIndex
CREATE INDEX "user_role_assignments_user_id_idx" ON "user_role_assignments"("user_id");

-- CreateIndex
CREATE INDEX "user_role_assignments_organisation_id_idx" ON "user_role_assignments"("organisation_id");

-- CreateIndex
CREATE UNIQUE INDEX "access_tokens_token_hash_key" ON "access_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "access_tokens_user_id_purpose_idx" ON "access_tokens"("user_id", "purpose");

-- CreateIndex
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");

-- CreateIndex
CREATE INDEX "audit_logs_organisation_id_created_at_idx" ON "audit_logs"("organisation_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_logs_entity_type_entity_id_idx" ON "audit_logs"("entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "activity_entries_organisation_id_entity_type_entity_id_idx" ON "activity_entries"("organisation_id", "entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "tasks_organisation_id_assignee_id_status_idx" ON "tasks"("organisation_id", "assignee_id", "status");

-- CreateIndex
CREATE INDEX "tasks_source_type_source_id_idx" ON "tasks"("source_type", "source_id");

-- CreateIndex
CREATE UNIQUE INDEX "tasks_organisation_id_reference_key" ON "tasks"("organisation_id", "reference");

-- CreateIndex
CREATE INDEX "notifications_user_id_read_at_idx" ON "notifications"("user_id", "read_at");

-- CreateIndex
CREATE INDEX "evidence_organisation_id_linked_entity_type_linked_entity_i_idx" ON "evidence"("organisation_id", "linked_entity_type", "linked_entity_id");

-- CreateIndex
CREATE UNIQUE INDEX "compliance_categories_organisation_id_name_key" ON "compliance_categories"("organisation_id", "name");

-- CreateIndex
CREATE INDEX "compliance_requirements_organisation_id_category_id_idx" ON "compliance_requirements"("organisation_id", "category_id");

-- CreateIndex
CREATE UNIQUE INDEX "compliance_requirements_organisation_id_reference_key" ON "compliance_requirements"("organisation_id", "reference");

-- CreateIndex
CREATE INDEX "compliance_assignments_organisation_id_care_home_id_status_idx" ON "compliance_assignments"("organisation_id", "care_home_id", "status");

-- CreateIndex
CREATE INDEX "compliance_assignments_next_review_date_idx" ON "compliance_assignments"("next_review_date");

-- CreateIndex
CREATE UNIQUE INDEX "compliance_assignments_requirement_id_care_home_id_key" ON "compliance_assignments"("requirement_id", "care_home_id");

-- CreateIndex
CREATE INDEX "compliance_reviews_assignment_id_created_at_idx" ON "compliance_reviews"("assignment_id", "created_at");

-- CreateIndex
CREATE INDEX "compliance_reviews_organisation_id_approval_status_idx" ON "compliance_reviews"("organisation_id", "approval_status");

-- AddForeignKey
ALTER TABLE "regions" ADD CONSTRAINT "regions_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "regions" ADD CONSTRAINT "regions_manager_id_fkey" FOREIGN KEY ("manager_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_homes" ADD CONSTRAINT "care_homes_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_homes" ADD CONSTRAINT "care_homes_region_id_fkey" FOREIGN KEY ("region_id") REFERENCES "regions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_homes" ADD CONSTRAINT "care_homes_home_manager_id_fkey" FOREIGN KEY ("home_manager_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_homes" ADD CONSTRAINT "care_homes_deputy_manager_id_fkey" FOREIGN KEY ("deputy_manager_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "departments" ADD CONSTRAINT "departments_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "departments" ADD CONSTRAINT "departments_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "departments" ADD CONSTRAINT "departments_manager_id_fkey" FOREIGN KEY ("manager_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_reporting_manager_id_fkey" FOREIGN KEY ("reporting_manager_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "roles" ADD CONSTRAINT "roles_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_role_assignments" ADD CONSTRAINT "user_role_assignments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_role_assignments" ADD CONSTRAINT "user_role_assignments_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_role_assignments" ADD CONSTRAINT "user_role_assignments_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_tokens" ADD CONSTRAINT "access_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_assignee_id_fkey" FOREIGN KEY ("assignee_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compliance_categories" ADD CONSTRAINT "compliance_categories_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compliance_requirements" ADD CONSTRAINT "compliance_requirements_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compliance_requirements" ADD CONSTRAINT "compliance_requirements_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "compliance_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compliance_assignments" ADD CONSTRAINT "compliance_assignments_requirement_id_fkey" FOREIGN KEY ("requirement_id") REFERENCES "compliance_requirements"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compliance_assignments" ADD CONSTRAINT "compliance_assignments_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compliance_assignments" ADD CONSTRAINT "compliance_assignments_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compliance_reviews" ADD CONSTRAINT "compliance_reviews_assignment_id_fkey" FOREIGN KEY ("assignment_id") REFERENCES "compliance_assignments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
