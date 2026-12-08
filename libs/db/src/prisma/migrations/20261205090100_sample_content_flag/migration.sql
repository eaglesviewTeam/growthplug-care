-- AlterTable
ALTER TABLE "assessment_frameworks" ADD COLUMN     "is_sample" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "regulations" ADD COLUMN     "is_sample" BOOLEAN NOT NULL DEFAULT false;


-- Content already in the database was written as demo wording.
UPDATE "assessment_frameworks" SET "is_sample" = true;
UPDATE "regulations" SET "is_sample" = true;
