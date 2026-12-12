-- CreateTable
CREATE TABLE "care_assessment_wording" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "assessment_type" TEXT NOT NULL,
    "wording" JSONB NOT NULL,
    "updated_by" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "care_assessment_wording_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "care_assessment_wording_organisation_id_assessment_type_key" ON "care_assessment_wording"("organisation_id", "assessment_type");
