-- CreateEnum
CREATE TYPE "staff_request_status" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');

-- CreateTable
CREATE TABLE "rota_shift_templates" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "shift_type" TEXT NOT NULL,
    "start_time" TEXT NOT NULL,
    "end_time" TEXT NOT NULL,
    "break_minutes" INTEGER NOT NULL DEFAULT 0,
    "required_skills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rota_shift_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staffing_requirements" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "department_id" TEXT,
    "shift_type" TEXT NOT NULL,
    "minimum_staff" INTEGER NOT NULL,
    "required_skills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "rationale" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "staffing_requirements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rota_settings" (
    "care_home_id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "maximum_weekly_hours" INTEGER NOT NULL DEFAULT 48,
    "minimum_rest_hours" INTEGER NOT NULL DEFAULT 11,
    "late_grace_minutes" INTEGER NOT NULL DEFAULT 10,
    "overtime_threshold_minutes" INTEGER NOT NULL DEFAULT 15,
    "paid_breaks" BOOLEAN NOT NULL DEFAULT false,
    "geolocation_enabled" BOOLEAN NOT NULL DEFAULT false,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "geofence_metres" INTEGER NOT NULL DEFAULT 200,
    "other_absence_types" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rota_settings_pkey" PRIMARY KEY ("care_home_id")
);

-- CreateTable
CREATE TABLE "staff_contracts" (
    "user_id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "contracted_weekly_hours" DOUBLE PRECISION,
    "hourly_rate" DOUBLE PRECISION,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "staff_contracts_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "staff_absences" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "other_type" TEXT,
    "starts_on" DATE NOT NULL,
    "ends_on" DATE NOT NULL,
    "note" TEXT,
    "status" "staff_request_status" NOT NULL DEFAULT 'PENDING',
    "requested_by_id" TEXT NOT NULL,
    "decided_by_id" TEXT,
    "decided_at" TIMESTAMP(3),
    "decision_note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "staff_absences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_availability" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "is_available" BOOLEAN NOT NULL,
    "note" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "staff_availability_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shift_requests" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "shift_id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "requested_by_id" TEXT NOT NULL,
    "proposed_user_id" TEXT,
    "note" TEXT,
    "status" "staff_request_status" NOT NULL DEFAULT 'PENDING',
    "decided_by_id" TEXT,
    "decided_at" TIMESTAMP(3),
    "decision_note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shift_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "rota_shift_templates_organisation_id_idx" ON "rota_shift_templates"("organisation_id");

-- CreateIndex
CREATE UNIQUE INDEX "rota_shift_templates_care_home_id_name_key" ON "rota_shift_templates"("care_home_id", "name");

-- CreateIndex
CREATE INDEX "staffing_requirements_organisation_id_care_home_id_idx" ON "staffing_requirements"("organisation_id", "care_home_id");

-- CreateIndex
CREATE INDEX "rota_settings_organisation_id_idx" ON "rota_settings"("organisation_id");

-- CreateIndex
CREATE INDEX "staff_contracts_organisation_id_idx" ON "staff_contracts"("organisation_id");

-- CreateIndex
CREATE INDEX "staff_absences_organisation_id_care_home_id_starts_on_idx" ON "staff_absences"("organisation_id", "care_home_id", "starts_on");

-- CreateIndex
CREATE INDEX "staff_absences_user_id_starts_on_idx" ON "staff_absences"("user_id", "starts_on");

-- CreateIndex
CREATE INDEX "staff_availability_organisation_id_care_home_id_date_idx" ON "staff_availability"("organisation_id", "care_home_id", "date");

-- CreateIndex
CREATE UNIQUE INDEX "staff_availability_user_id_care_home_id_date_key" ON "staff_availability"("user_id", "care_home_id", "date");

-- CreateIndex
CREATE INDEX "shift_requests_organisation_id_care_home_id_status_idx" ON "shift_requests"("organisation_id", "care_home_id", "status");

-- CreateIndex
CREATE INDEX "shift_requests_shift_id_idx" ON "shift_requests"("shift_id");

