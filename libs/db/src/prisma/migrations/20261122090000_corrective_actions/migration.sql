-- CreateEnum
CREATE TYPE "corrective_action_status" AS ENUM ('OPEN', 'ASSIGNED', 'IN_PROGRESS', 'SUBMITTED', 'VERIFIED', 'CLOSED', 'REJECTED', 'CANCELLED', 'REOPENED');

-- CreateEnum
CREATE TYPE "corrective_action_source" AS ENUM ('AUDIT_FINDING', 'COMPLIANCE_REVIEW', 'MANUAL');

-- AlterEnum
ALTER TYPE "task_type" ADD VALUE 'CORRECTIVE_ACTION';

-- CreateTable
CREATE TABLE "corrective_actions" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "source_type" "corrective_action_source" NOT NULL DEFAULT 'MANUAL',
    "source_id" TEXT,
    "source_reference" TEXT,
    "source_title" TEXT,
    "priority" "risk_level" NOT NULL DEFAULT 'MEDIUM',
    "risk_level" "risk_level",
    "owner_id" TEXT,
    "manager_id" TEXT,
    "raised_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "due_date" TIMESTAMP(3) NOT NULL,
    "action_plan" TEXT,
    "verification_requirements" TEXT,
    "progress" INTEGER NOT NULL DEFAULT 0,
    "status" "corrective_action_status" NOT NULL DEFAULT 'OPEN',
    "submitted_at" TIMESTAMP(3),
    "verified_at" TIMESTAMP(3),
    "verified_by_id" TEXT,
    "verification_comments" TEXT,
    "closure_comments" TEXT,
    "closed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "corrective_actions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "corrective_actions_organisation_id_reference_key" ON "corrective_actions"("organisation_id", "reference");
CREATE INDEX "corrective_actions_organisation_id_care_home_id_status_idx" ON "corrective_actions"("organisation_id", "care_home_id", "status");
CREATE INDEX "corrective_actions_owner_id_status_idx" ON "corrective_actions"("owner_id", "status");
CREATE INDEX "corrective_actions_source_type_source_id_idx" ON "corrective_actions"("source_type", "source_id");
CREATE INDEX "corrective_actions_due_date_idx" ON "corrective_actions"("due_date");

-- AddForeignKey
ALTER TABLE "corrective_actions" ADD CONSTRAINT "corrective_actions_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "corrective_actions" ADD CONSTRAINT "corrective_actions_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "corrective_actions" ADD CONSTRAINT "corrective_actions_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "corrective_actions" ADD CONSTRAINT "corrective_actions_manager_id_fkey" FOREIGN KEY ("manager_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Grant the new corrective action permissions to the built-in roles of existing organisations.
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['correctiveAction:view', 'correctiveAction:create', 'correctiveAction:edit', 'correctiveAction:assign', 'correctiveAction:submit', 'correctiveAction:verify', 'correctiveAction:close', 'correctiveAction:export']::text[])) WHERE "key" IN ('organisation_administrator', 'compliance_manager', 'regional_manager') AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['correctiveAction:view', 'correctiveAction:export']::text[])) WHERE "key" = 'group_management' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['correctiveAction:view', 'correctiveAction:create', 'correctiveAction:verify', 'correctiveAction:close', 'correctiveAction:export']::text[])) WHERE "key" = 'quality_assurance_manager' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['correctiveAction:view', 'correctiveAction:create', 'correctiveAction:edit', 'correctiveAction:assign', 'correctiveAction:submit', 'correctiveAction:verify', 'correctiveAction:close']::text[])) WHERE "key" = 'care_home_manager' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['correctiveAction:view', 'correctiveAction:create', 'correctiveAction:edit', 'correctiveAction:assign', 'correctiveAction:submit']::text[])) WHERE "key" = 'deputy_home_manager' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['correctiveAction:view', 'correctiveAction:create', 'correctiveAction:edit', 'correctiveAction:submit']::text[])) WHERE "key" = 'compliance_officer' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['correctiveAction:submit']::text[])) WHERE "key" IN ('department_manager', 'staff_member', 'auditor') AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['correctiveAction:view']::text[])) WHERE "key" = 'read_only_reviewer' AND "is_system" = true;
