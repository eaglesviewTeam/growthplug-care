-- AlterTable
ALTER TABLE "evidence" ADD COLUMN     "captured_at" TIMESTAMP(3),
ADD COLUMN     "latitude" DOUBLE PRECISION,
ADD COLUMN     "longitude" DOUBLE PRECISION;
-- AlterTable
ALTER TABLE "care_observations" ADD COLUMN     "note" TEXT;
-- AlterTable
ALTER TABLE "care_handovers" ADD COLUMN     "attended_resident_ids" TEXT[] DEFAULT ARRAY[]::TEXT[];
