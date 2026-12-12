-- CreateTable
CREATE TABLE "medication_gp_reviews" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "resident_id" TEXT NOT NULL,
    "reviewed_on" DATE NOT NULL,
    "gp_name" TEXT NOT NULL,
    "note" TEXT,
    "recorded_by" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "medication_gp_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "medication_gp_reviews_resident_id_reviewed_on_idx" ON "medication_gp_reviews"("resident_id", "reviewed_on");

-- CreateIndex
CREATE INDEX "medication_gp_reviews_organisation_id_care_home_id_idx" ON "medication_gp_reviews"("organisation_id", "care_home_id");

-- The record is append-only: refuse any change or removal of an entry.
CREATE TRIGGER medication_gp_reviews_append_only
BEFORE UPDATE OR DELETE ON "medication_gp_reviews"
FOR EACH ROW EXECUTE FUNCTION medication_administrations_block_change();
