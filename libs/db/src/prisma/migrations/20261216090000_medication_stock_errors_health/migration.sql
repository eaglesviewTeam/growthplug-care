-- CreateTable
CREATE TABLE "medication_stock" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "resident_id" TEXT NOT NULL,
    "medication_id" TEXT NOT NULL,
    "is_controlled" BOOLEAN NOT NULL DEFAULT false,
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "unit" TEXT NOT NULL DEFAULT 'tablets',
    "reorder_level" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" JSONB,

    CONSTRAINT "medication_stock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "medication_stock_movements" (
    "id" TEXT NOT NULL,
    "stock_id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "resident_id" TEXT NOT NULL,
    "medication_id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "change" INTEGER NOT NULL,
    "balance_after" INTEGER NOT NULL,
    "reason" TEXT,
    "recorded_by_id" TEXT NOT NULL,
    "recorded_by_name" TEXT NOT NULL,
    "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "witness_id" TEXT,
    "witness_name" TEXT,

    CONSTRAINT "medication_stock_movements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "medication_errors" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "resident_id" TEXT,
    "medication_id" TEXT,
    "kind" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "occurred_at" TIMESTAMP(3) NOT NULL,
    "description" TEXT NOT NULL,
    "action_taken" TEXT,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "reported_by_id" TEXT NOT NULL,
    "reported_by_name" TEXT NOT NULL,
    "reviewed_by_id" TEXT,
    "reviewed_by_name" TEXT,
    "review_note" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "medication_errors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "resident_appointments" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "resident_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "starts_at" TIMESTAMP(3) NOT NULL,
    "location" TEXT,
    "with_whom" TEXT,
    "notes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'SCHEDULED',
    "outcome" TEXT,
    "created_by" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "resident_appointments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "resident_care_notes" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "resident_id" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "recorded_by_id" TEXT NOT NULL,
    "recorded_by_name" TEXT NOT NULL,
    "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "resident_care_notes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "medication_stock_medication_id_key" ON "medication_stock"("medication_id");
CREATE INDEX "medication_stock_organisation_id_care_home_id_idx" ON "medication_stock"("organisation_id", "care_home_id");
CREATE INDEX "medication_stock_resident_id_idx" ON "medication_stock"("resident_id");
CREATE INDEX "medication_stock_movements_stock_id_recorded_at_idx" ON "medication_stock_movements"("stock_id", "recorded_at");
CREATE INDEX "medication_stock_movements_organisation_id_care_home_id_idx" ON "medication_stock_movements"("organisation_id", "care_home_id");
CREATE INDEX "medication_errors_organisation_id_care_home_id_status_idx" ON "medication_errors"("organisation_id", "care_home_id", "status");
CREATE INDEX "medication_errors_resident_id_idx" ON "medication_errors"("resident_id");
CREATE INDEX "resident_appointments_organisation_id_care_home_id_starts_at_idx" ON "resident_appointments"("organisation_id", "care_home_id", "starts_at");
CREATE INDEX "resident_appointments_resident_id_starts_at_idx" ON "resident_appointments"("resident_id", "starts_at");
CREATE INDEX "resident_care_notes_resident_id_recorded_at_idx" ON "resident_care_notes"("resident_id", "recorded_at");
CREATE INDEX "resident_care_notes_organisation_id_care_home_id_recorded_at_idx" ON "resident_care_notes"("organisation_id", "care_home_id", "recorded_at");

-- The stock ledger and the care notes are append-only: refuse any change or removal of an entry.
CREATE OR REPLACE FUNCTION append_only_block_change() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'This record cannot be changed or deleted. Add a new entry instead.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER medication_stock_movements_append_only
BEFORE UPDATE OR DELETE ON "medication_stock_movements"
FOR EACH ROW EXECUTE FUNCTION append_only_block_change();

CREATE TRIGGER resident_care_notes_append_only
BEFORE UPDATE OR DELETE ON "resident_care_notes"
FOR EACH ROW EXECUTE FUNCTION append_only_block_change();
