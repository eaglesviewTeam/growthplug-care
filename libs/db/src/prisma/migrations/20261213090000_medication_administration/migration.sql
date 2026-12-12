-- CreateTable
CREATE TABLE "medication_schedules" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "resident_id" TEXT NOT NULL,
    "medication_id" TEXT NOT NULL,
    "times" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "is_as_needed" BOOLEAN NOT NULL DEFAULT false,
    "min_gap_minutes" INTEGER,
    "max_per_day" INTEGER,
    "requires_witness" BOOLEAN NOT NULL DEFAULT false,
    "before_minutes" INTEGER NOT NULL DEFAULT 60,
    "after_minutes" INTEGER NOT NULL DEFAULT 60,
    "missed_after_minutes" INTEGER NOT NULL DEFAULT 240,
    "starts_on" DATE,
    "ends_on" DATE,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" JSONB,

    CONSTRAINT "medication_schedules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "medication_administrations" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "resident_id" TEXT NOT NULL,
    "medication_id" TEXT NOT NULL,
    "schedule_id" TEXT,
    "due_at" TIMESTAMP(3),
    "outcome" TEXT NOT NULL,
    "reason" TEXT,
    "note" TEXT,
    "dose_given" TEXT,
    "effect" TEXT,
    "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "recorded_by_id" TEXT NOT NULL,
    "recorded_by_name" TEXT NOT NULL,
    "witness_id" TEXT,
    "witness_name" TEXT,
    "is_late" BOOLEAN NOT NULL DEFAULT false,
    "is_late_entry" BOOLEAN NOT NULL DEFAULT false,
    "corrects_id" TEXT,
    "correction_reason" TEXT,
    "device_info" TEXT,

    CONSTRAINT "medication_administrations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "medication_schedules_organisation_id_care_home_id_idx" ON "medication_schedules"("organisation_id", "care_home_id");
CREATE INDEX "medication_schedules_resident_id_idx" ON "medication_schedules"("resident_id");
CREATE INDEX "medication_schedules_medication_id_idx" ON "medication_schedules"("medication_id");
CREATE INDEX "medication_administrations_resident_id_recorded_at_idx" ON "medication_administrations"("resident_id", "recorded_at");
CREATE INDEX "medication_administrations_schedule_id_due_at_idx" ON "medication_administrations"("schedule_id", "due_at");
CREATE INDEX "medication_administrations_organisation_id_care_home_id_due_at_idx" ON "medication_administrations"("organisation_id", "care_home_id", "due_at");

-- The record is append-only: refuse any change or removal of an entry.
CREATE OR REPLACE FUNCTION medication_administrations_block_change() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Medication records cannot be changed or deleted. Add a correction instead.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER medication_administrations_append_only
BEFORE UPDATE OR DELETE ON "medication_administrations"
FOR EACH ROW EXECUTE FUNCTION medication_administrations_block_change();

-- CreateTable
CREATE TABLE "medication_missed_alerts" (
    "id" TEXT NOT NULL,
    "schedule_id" TEXT NOT NULL,
    "due_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "medication_missed_alerts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "medication_missed_alerts_schedule_id_due_at_key" ON "medication_missed_alerts"("schedule_id", "due_at");
