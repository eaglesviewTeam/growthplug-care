-- CreateEnum
CREATE TYPE "care_response_status" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'SUPERSEDED');

-- CreateTable
CREATE TABLE "resident_care_forms" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "resident_id" TEXT NOT NULL,
    "form_key" TEXT NOT NULL,
    "applies" BOOLEAN NOT NULL,
    "set_by_id" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "resident_care_forms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care_form_responses" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "resident_id" TEXT NOT NULL,
    "form_id" TEXT NOT NULL,
    "form_key" TEXT NOT NULL,
    "form_name" TEXT NOT NULL,
    "form_version" INTEGER NOT NULL,
    "definition" JSONB NOT NULL,
    "answers" JSONB NOT NULL,
    "status" "care_response_status" NOT NULL DEFAULT 'PENDING',
    "submitted_by_id" TEXT NOT NULL,
    "submitted_by_name" TEXT NOT NULL,
    "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decided_by_id" TEXT,
    "decided_by_name" TEXT,
    "decided_at" TIMESTAMP(3),
    "decision_note" TEXT,

    CONSTRAINT "care_form_responses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "resident_diagnoses" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "resident_id" TEXT NOT NULL,
    "condition" TEXT NOT NULL,
    "diagnosed_on" DATE,
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" JSONB,
    "updated_by" JSONB,

    CONSTRAINT "resident_diagnoses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "resident_medications" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "resident_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "dose" TEXT,
    "route" TEXT,
    "frequency" TEXT,
    "reason" TEXT,
    "prescriber" TEXT,
    "start_date" DATE,
    "stopped_at" TIMESTAMP(3),
    "stop_reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" JSONB,
    "updated_by" JSONB,

    CONSTRAINT "resident_medications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "resident_care_forms_resident_id_form_key_key" ON "resident_care_forms"("resident_id", "form_key");

-- CreateIndex
CREATE INDEX "care_form_responses_organisation_id_care_home_id_status_idx" ON "care_form_responses"("organisation_id", "care_home_id", "status");

-- CreateIndex
CREATE INDEX "care_form_responses_resident_id_form_key_submitted_at_idx" ON "care_form_responses"("resident_id", "form_key", "submitted_at");

-- CreateIndex
CREATE INDEX "resident_diagnoses_resident_id_idx" ON "resident_diagnoses"("resident_id");

-- CreateIndex
CREATE INDEX "resident_medications_resident_id_idx" ON "resident_medications"("resident_id");

