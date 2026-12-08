-- CreateEnum
CREATE TYPE "care_activity_outcome" AS ENUM ('DONE', 'NOT_DONE', 'REFUSED');

-- CreateTable
CREATE TABLE "care_assignments" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "resident_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "starts_on" DATE NOT NULL,
    "ends_on" DATE,
    "assigned_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "care_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care_activities" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "resident_id" TEXT NOT NULL,
    "care_plan_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "instructions" TEXT,
    "due_time" TEXT,
    "days" INTEGER[],
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "care_activities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care_activity_logs" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "resident_id" TEXT NOT NULL,
    "activity_id" TEXT NOT NULL,
    "care_date" DATE NOT NULL,
    "outcome" "care_activity_outcome" NOT NULL,
    "note" TEXT,
    "recorded_by_id" TEXT NOT NULL,
    "recorded_by_name" TEXT NOT NULL,
    "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "care_activity_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "care_assignments_user_id_ends_on_idx" ON "care_assignments"("user_id", "ends_on");

-- CreateIndex
CREATE INDEX "care_assignments_resident_id_idx" ON "care_assignments"("resident_id");

-- CreateIndex
CREATE INDEX "care_activities_resident_id_idx" ON "care_activities"("resident_id");

-- CreateIndex
CREATE INDEX "care_activities_care_plan_id_idx" ON "care_activities"("care_plan_id");

-- CreateIndex
CREATE INDEX "care_activity_logs_organisation_id_care_home_id_care_date_idx" ON "care_activity_logs"("organisation_id", "care_home_id", "care_date");

-- CreateIndex
CREATE INDEX "care_activity_logs_resident_id_care_date_idx" ON "care_activity_logs"("resident_id", "care_date");

-- CreateIndex
CREATE UNIQUE INDEX "care_activity_logs_activity_id_care_date_key" ON "care_activity_logs"("activity_id", "care_date");

-- AddForeignKey
ALTER TABLE "care_activities" ADD CONSTRAINT "care_activities_care_plan_id_fkey" FOREIGN KEY ("care_plan_id") REFERENCES "care_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_activity_logs" ADD CONSTRAINT "care_activity_logs_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "care_activities"("id") ON DELETE CASCADE ON UPDATE CASCADE;


UPDATE "roles" SET "permissions" = array_append("permissions", 'clinical:assign')
WHERE "is_system" = true AND "key" IN ('organisation_administrator', 'care_home_manager', 'deputy_home_manager', 'clinical_lead') AND NOT ('clinical:assign' = ANY("permissions"));
