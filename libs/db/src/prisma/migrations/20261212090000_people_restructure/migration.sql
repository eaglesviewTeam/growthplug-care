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
