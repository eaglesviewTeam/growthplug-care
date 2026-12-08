-- CreateEnum
CREATE TYPE "framework_item_status" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "cqc_rating_level" AS ENUM ('OUTSTANDING', 'GOOD', 'REQUIRES_IMPROVEMENT', 'INADEQUATE');

-- CreateEnum
CREATE TYPE "cqc_assessment_status" AS ENUM ('DRAFT', 'IN_PROGRESS', 'PENDING_REVIEW', 'APPROVED', 'RETURNED');

-- CreateEnum
CREATE TYPE "cqc_assessment_type" AS ENUM ('INITIAL', 'PERIODIC', 'FOLLOW_UP');

-- CreateEnum
CREATE TYPE "cqc_framework_kind" AS ENUM ('QUALITY_STATEMENTS', 'KLOES');

-- CreateEnum
CREATE TYPE "methodology_status" AS ENUM ('DRAFT', 'ACTIVE', 'RETIRED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "corrective_action_source" ADD VALUE 'CQC_ASSESSMENT';
ALTER TYPE "corrective_action_source" ADD VALUE 'INSPECTION';
ALTER TYPE "corrective_action_source" ADD VALUE 'REGULATORY_BREACH';

-- AlterTable
ALTER TABLE "evidence" ADD COLUMN     "domains" "cqc_domain"[] DEFAULT ARRAY[]::"cqc_domain"[],
ADD COLUMN     "record_id" TEXT,
ADD COLUMN     "record_type" TEXT,
ADD COLUMN     "source" TEXT;

-- AlterTable
ALTER TABLE "corrective_actions" ADD COLUMN     "root_cause" TEXT;

-- AlterTable
ALTER TABLE "quality_statements" ADD COLUMN     "assessment_questions" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "evidence_requirements" TEXT,
ADD COLUMN     "expected_outcomes" TEXT,
ADD COLUMN     "status" "framework_item_status" NOT NULL DEFAULT 'PUBLISHED',
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "kloes" ADD COLUMN     "assessment_questions" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "description" TEXT,
ADD COLUMN     "evidence_requirements" TEXT,
ADD COLUMN     "expected_outcomes" TEXT,
ADD COLUMN     "status" "framework_item_status" NOT NULL DEFAULT 'PUBLISHED',
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "regulations" ADD COLUMN     "domains" "cqc_domain"[] DEFAULT ARRAY[]::"cqc_domain"[],
ADD COLUMN     "expected_evidence" TEXT,
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1;

-- CreateTable
CREATE TABLE "regulation_versions" (
    "id" TEXT NOT NULL,
    "regulation_id" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "snapshot" JSONB NOT NULL,
    "changed_by_id" TEXT,
    "changed_by_name" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "regulation_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evidence_links" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "evidence_id" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" JSONB,

    CONSTRAINT "evidence_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cqc_assessments" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "framework_id" TEXT NOT NULL,
    "framework_kind" "cqc_framework_kind" NOT NULL,
    "framework_version" TEXT NOT NULL,
    "domains" "cqc_domain"[],
    "period_start" TIMESTAMP(3) NOT NULL,
    "period_end" TIMESTAMP(3) NOT NULL,
    "lead_id" TEXT NOT NULL,
    "type" "cqc_assessment_type" NOT NULL DEFAULT 'PERIODIC',
    "status" "cqc_assessment_status" NOT NULL DEFAULT 'DRAFT',
    "result" JSONB,
    "approved_result" JSONB,
    "overall_rating" "cqc_rating_level",
    "submitted_by_id" TEXT,
    "submitted_at" TIMESTAMP(3),
    "decided_by_id" TEXT,
    "decided_at" TIMESTAMP(3),
    "decision_comments" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" JSONB,
    "updated_by" JSONB,

    CONSTRAINT "cqc_assessments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cqc_assessment_items" (
    "id" TEXT NOT NULL,
    "assessment_id" TEXT NOT NULL,
    "item_kind" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "domain" "cqc_domain" NOT NULL,
    "questions" JSONB NOT NULL DEFAULT '[]',
    "expected_outcomes" TEXT,
    "source_version" INTEGER NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "rating" "cqc_rating_level",
    "insufficient_evidence" BOOLEAN NOT NULL DEFAULT false,
    "comments" TEXT,
    "responded_by_id" TEXT,
    "responded_at" TIMESTAMP(3),

    CONSTRAINT "cqc_assessment_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cqc_rating_methodologies" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "status" "methodology_status" NOT NULL DEFAULT 'DRAFT',
    "rules" JSONB NOT NULL,
    "notes" TEXT,
    "activated_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" JSONB,

    CONSTRAINT "cqc_rating_methodologies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_StatementRegulations" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_StatementRegulations_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateTable
CREATE TABLE "_KloeRegulations" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_KloeRegulations_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE UNIQUE INDEX "regulation_versions_regulation_id_version_key" ON "regulation_versions"("regulation_id", "version");

-- CreateIndex
CREATE INDEX "evidence_links_organisation_id_entity_type_entity_id_idx" ON "evidence_links"("organisation_id", "entity_type", "entity_id");

-- CreateIndex
CREATE UNIQUE INDEX "evidence_links_evidence_id_entity_type_entity_id_key" ON "evidence_links"("evidence_id", "entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "cqc_assessments_organisation_id_care_home_id_status_idx" ON "cqc_assessments"("organisation_id", "care_home_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "cqc_assessments_organisation_id_reference_key" ON "cqc_assessments"("organisation_id", "reference");

-- CreateIndex
CREATE INDEX "cqc_assessment_items_assessment_id_domain_idx" ON "cqc_assessment_items"("assessment_id", "domain");

-- CreateIndex
CREATE UNIQUE INDEX "cqc_rating_methodologies_organisation_id_version_key" ON "cqc_rating_methodologies"("organisation_id", "version");

-- CreateIndex
CREATE INDEX "_StatementRegulations_B_index" ON "_StatementRegulations"("B");

-- CreateIndex
CREATE INDEX "_KloeRegulations_B_index" ON "_KloeRegulations"("B");

-- AddForeignKey
ALTER TABLE "regulation_versions" ADD CONSTRAINT "regulation_versions_regulation_id_fkey" FOREIGN KEY ("regulation_id") REFERENCES "regulations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidence_links" ADD CONSTRAINT "evidence_links_evidence_id_fkey" FOREIGN KEY ("evidence_id") REFERENCES "evidence"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cqc_assessment_items" ADD CONSTRAINT "cqc_assessment_items_assessment_id_fkey" FOREIGN KEY ("assessment_id") REFERENCES "cqc_assessments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_StatementRegulations" ADD CONSTRAINT "_StatementRegulations_A_fkey" FOREIGN KEY ("A") REFERENCES "quality_statements"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_StatementRegulations" ADD CONSTRAINT "_StatementRegulations_B_fkey" FOREIGN KEY ("B") REFERENCES "regulations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_KloeRegulations" ADD CONSTRAINT "_KloeRegulations_A_fkey" FOREIGN KEY ("A") REFERENCES "kloes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_KloeRegulations" ADD CONSTRAINT "_KloeRegulations_B_fkey" FOREIGN KEY ("B") REFERENCES "regulations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

