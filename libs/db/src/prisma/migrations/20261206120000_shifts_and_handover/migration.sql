-- CreateEnum
CREATE TYPE "rota_shift_status" AS ENUM ('DRAFT', 'PUBLISHED', 'CANCELLED');

-- CreateTable
CREATE TABLE "rota_shifts" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "department_id" TEXT,
    "user_id" TEXT,
    "shift_date" DATE NOT NULL,
    "start_time" TEXT NOT NULL,
    "end_time" TEXT NOT NULL,
    "start_at" TIMESTAMP(3) NOT NULL,
    "end_at" TIMESTAMP(3) NOT NULL,
    "break_minutes" INTEGER NOT NULL DEFAULT 0,
    "shift_type" TEXT NOT NULL,
    "status" "rota_shift_status" NOT NULL DEFAULT 'DRAFT',
    "required_skills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "resident_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "notes" TEXT,
    "series_id" TEXT,
    "published_at" TIMESTAMP(3),
    "created_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rota_shifts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care_handovers" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "resident_id" TEXT,
    "shift_id" TEXT,
    "note" TEXT NOT NULL,
    "is_important" BOOLEAN NOT NULL DEFAULT false,
    "author_id" TEXT NOT NULL,
    "author_name" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "care_handovers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care_handover_reads" (
    "id" TEXT NOT NULL,
    "handover_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "user_name" TEXT NOT NULL,
    "read_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "care_handover_reads_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "rota_shifts_organisation_id_care_home_id_shift_date_idx" ON "rota_shifts"("organisation_id", "care_home_id", "shift_date");

-- CreateIndex
CREATE INDEX "rota_shifts_user_id_start_at_idx" ON "rota_shifts"("user_id", "start_at");

-- CreateIndex
CREATE INDEX "care_handovers_organisation_id_care_home_id_created_at_idx" ON "care_handovers"("organisation_id", "care_home_id", "created_at");

-- CreateIndex
CREATE INDEX "care_handovers_resident_id_idx" ON "care_handovers"("resident_id");

-- CreateIndex
CREATE UNIQUE INDEX "care_handover_reads_handover_id_user_id_key" ON "care_handover_reads"("handover_id", "user_id");

-- AddForeignKey
ALTER TABLE "care_handover_reads" ADD CONSTRAINT "care_handover_reads_handover_id_fkey" FOREIGN KEY ("handover_id") REFERENCES "care_handovers"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Rota permissions for existing organisations' system roles.
UPDATE "roles" r SET "permissions" = ARRAY(SELECT DISTINCT unnest(r."permissions" || g.keys))
FROM (VALUES
  ('organisation_administrator', ARRAY['rota:view','rota:create','rota:edit','rota:approve','rota:submit','rota:export','rota:configure']),
  ('care_home_manager', ARRAY['rota:view','rota:create','rota:edit','rota:approve','rota:submit','rota:export','rota:configure']),
  ('deputy_home_manager', ARRAY['rota:view','rota:create','rota:edit','rota:approve','rota:submit']),
  ('regional_manager', ARRAY['rota:view','rota:export']),
  ('department_manager', ARRAY['rota:view','rota:submit']),
  ('clinical_lead', ARRAY['rota:view','rota:submit']),
  ('staff_member', ARRAY['rota:submit'])
) AS g(key, keys)
WHERE r."is_system" = true AND r."key" = g.key;
