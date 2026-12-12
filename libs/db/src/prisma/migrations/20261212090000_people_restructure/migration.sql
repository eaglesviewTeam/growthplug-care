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
