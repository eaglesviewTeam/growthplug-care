-- CreateEnum
CREATE TYPE "cqc_domain" AS ENUM ('SAFE', 'EFFECTIVE', 'CARING', 'RESPONSIVE', 'WELL_LED');

-- AlterTable
ALTER TABLE "compliance_requirements" ADD COLUMN     "cqc_domains" "cqc_domain"[] DEFAULT ARRAY[]::"cqc_domain"[];

-- CreateTable
CREATE TABLE "assessment_frameworks" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" JSONB,
    "updated_by" JSONB,

    CONSTRAINT "assessment_frameworks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quality_statements" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "framework_id" TEXT NOT NULL,
    "domain" "cqc_domain" NOT NULL,
    "reference" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" JSONB,
    "updated_by" JSONB,

    CONSTRAINT "quality_statements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kloes" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "framework_id" TEXT NOT NULL,
    "domain" "cqc_domain" NOT NULL,
    "reference" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" JSONB,
    "updated_by" JSONB,

    CONSTRAINT "kloes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "regulations" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" JSONB,
    "updated_by" JSONB,

    CONSTRAINT "regulations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_ComplianceRequirementToQualityStatement" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_ComplianceRequirementToQualityStatement_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateTable
CREATE TABLE "_ComplianceRequirementToKloe" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_ComplianceRequirementToKloe_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateTable
CREATE TABLE "_ComplianceRequirementToRegulation" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_ComplianceRequirementToRegulation_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE UNIQUE INDEX "assessment_frameworks_organisation_id_name_key" ON "assessment_frameworks"("organisation_id", "name");

-- CreateIndex
CREATE INDEX "quality_statements_organisation_id_domain_idx" ON "quality_statements"("organisation_id", "domain");

-- CreateIndex
CREATE UNIQUE INDEX "quality_statements_framework_id_reference_key" ON "quality_statements"("framework_id", "reference");

-- CreateIndex
CREATE INDEX "kloes_organisation_id_domain_idx" ON "kloes"("organisation_id", "domain");

-- CreateIndex
CREATE UNIQUE INDEX "kloes_framework_id_reference_key" ON "kloes"("framework_id", "reference");

-- CreateIndex
CREATE UNIQUE INDEX "regulations_organisation_id_reference_key" ON "regulations"("organisation_id", "reference");

-- CreateIndex
CREATE INDEX "_ComplianceRequirementToQualityStatement_B_index" ON "_ComplianceRequirementToQualityStatement"("B");

-- CreateIndex
CREATE INDEX "_ComplianceRequirementToKloe_B_index" ON "_ComplianceRequirementToKloe"("B");

-- CreateIndex
CREATE INDEX "_ComplianceRequirementToRegulation_B_index" ON "_ComplianceRequirementToRegulation"("B");

-- AddForeignKey
ALTER TABLE "assessment_frameworks" ADD CONSTRAINT "assessment_frameworks_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quality_statements" ADD CONSTRAINT "quality_statements_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quality_statements" ADD CONSTRAINT "quality_statements_framework_id_fkey" FOREIGN KEY ("framework_id") REFERENCES "assessment_frameworks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kloes" ADD CONSTRAINT "kloes_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kloes" ADD CONSTRAINT "kloes_framework_id_fkey" FOREIGN KEY ("framework_id") REFERENCES "assessment_frameworks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "regulations" ADD CONSTRAINT "regulations_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ComplianceRequirementToQualityStatement" ADD CONSTRAINT "_ComplianceRequirementToQualityStatement_A_fkey" FOREIGN KEY ("A") REFERENCES "compliance_requirements"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ComplianceRequirementToQualityStatement" ADD CONSTRAINT "_ComplianceRequirementToQualityStatement_B_fkey" FOREIGN KEY ("B") REFERENCES "quality_statements"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ComplianceRequirementToKloe" ADD CONSTRAINT "_ComplianceRequirementToKloe_A_fkey" FOREIGN KEY ("A") REFERENCES "compliance_requirements"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ComplianceRequirementToKloe" ADD CONSTRAINT "_ComplianceRequirementToKloe_B_fkey" FOREIGN KEY ("B") REFERENCES "kloes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ComplianceRequirementToRegulation" ADD CONSTRAINT "_ComplianceRequirementToRegulation_A_fkey" FOREIGN KEY ("A") REFERENCES "compliance_requirements"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ComplianceRequirementToRegulation" ADD CONSTRAINT "_ComplianceRequirementToRegulation_B_fkey" FOREIGN KEY ("B") REFERENCES "regulations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

