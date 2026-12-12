-- AlterTable
ALTER TABLE "evidence" ADD COLUMN     "captured_at" TIMESTAMP(3),
ADD COLUMN     "latitude" DOUBLE PRECISION,
ADD COLUMN     "longitude" DOUBLE PRECISION;
-- AlterTable
ALTER TABLE "care_observations" ADD COLUMN     "note" TEXT;
-- AlterTable
ALTER TABLE "care_handovers" ADD COLUMN     "attended_resident_ids" TEXT[] DEFAULT ARRAY[]::TEXT[];
-- AlterTable
ALTER TABLE "rota_shifts" ADD COLUMN     "staff_required" INTEGER NOT NULL DEFAULT 1;
-- AlterTable
ALTER TABLE "care_forms" ADD COLUMN     "stages" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "approval_required" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "approver_type" TEXT NOT NULL DEFAULT 'MANAGER',
ADD COLUMN     "approver_id" TEXT;
UPDATE "care_forms" SET "stages" = ARRAY["stage"];
-- AlterTable
ALTER TABLE "care_form_responses" ADD COLUMN     "approver_ids" TEXT[] DEFAULT ARRAY[]::TEXT[];
-- CreateTable
CREATE TABLE "care_form_assignments" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT,
    "form_key" TEXT NOT NULL,
    "form_name" TEXT NOT NULL,
    "audience" TEXT NOT NULL,
    "resident_id" TEXT,
    "staff_user_id" TEXT,
    "frequency" TEXT NOT NULL,
    "starts_on" DATE,
    "ends_on" DATE,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "care_form_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "care_form_assignments_organisation_id_audience_form_key_idx" ON "care_form_assignments"("organisation_id", "audience", "form_key");

-- CreateIndex
CREATE INDEX "care_form_assignments_resident_id_idx" ON "care_form_assignments"("resident_id");

-- CreateTable
CREATE TABLE "staff_form_responses" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT,
    "assignment_id" TEXT,
    "staff_user_id" TEXT NOT NULL,
    "form_key" TEXT NOT NULL,
    "form_name" TEXT NOT NULL,
    "form_version" INTEGER NOT NULL,
    "definition" JSONB NOT NULL,
    "answers" JSONB NOT NULL,
    "submitted_by_id" TEXT NOT NULL,
    "submitted_by_name" TEXT NOT NULL,
    "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_form_responses_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "staff_form_responses_organisation_id_staff_user_id_form_key_submitted_at_idx" ON "staff_form_responses"("organisation_id", "staff_user_id", "form_key", "submitted_at");

-- CreateTable
CREATE TABLE "staff_checks" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "check_type" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "completed_on" DATE,
    "expires_on" DATE,
    "reference" TEXT,
    "note" TEXT,
    "recorded_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "staff_checks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "staff_checks_user_id_check_type_key" ON "staff_checks"("user_id", "check_type");

-- CreateIndex
CREATE INDEX "staff_checks_organisation_id_check_type_status_idx" ON "staff_checks"("organisation_id", "check_type", "status");

-- AlterTable
ALTER TABLE "care_observations" ADD COLUMN "category_id" TEXT, ADD COLUMN "category_name" TEXT;

-- CreateTable
CREATE TABLE "care_reading_categories" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT,
    "name" TEXT NOT NULL,
    "unit" TEXT,
    "is_numeric" BOOLEAN NOT NULL DEFAULT true,
    "normal_min" DOUBLE PRECISION,
    "normal_max" DOUBLE PRECISION,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "care_reading_categories_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "care_reading_categories_organisation_id_care_home_id_idx" ON "care_reading_categories"("organisation_id", "care_home_id");
