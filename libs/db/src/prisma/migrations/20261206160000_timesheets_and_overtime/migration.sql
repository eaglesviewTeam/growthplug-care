-- CreateEnum
CREATE TYPE "timesheet_status" AS ENUM ('OPEN', 'SUBMITTED', 'VERIFIED', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "timesheets" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "shift_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "work_date" DATE NOT NULL,
    "scheduled_minutes" INTEGER NOT NULL,
    "clock_in_at" TIMESTAMP(3),
    "clock_out_at" TIMESTAMP(3),
    "break_minutes" INTEGER NOT NULL DEFAULT 0,
    "actual_minutes" INTEGER NOT NULL DEFAULT 0,
    "extra_minutes" INTEGER NOT NULL DEFAULT 0,
    "overtime_status" TEXT NOT NULL DEFAULT 'NONE',
    "approved_overtime_minutes" INTEGER NOT NULL DEFAULT 0,
    "overtime_category_id" TEXT,
    "payable_minutes" INTEGER NOT NULL DEFAULT 0,
    "is_absent" BOOLEAN NOT NULL DEFAULT false,
    "status" "timesheet_status" NOT NULL DEFAULT 'OPEN',
    "employee_note" TEXT,
    "manager_comment" TEXT,
    "submitted_at" TIMESTAMP(3),
    "verified_by_id" TEXT,
    "verified_at" TIMESTAMP(3),
    "approved_by_id" TEXT,
    "approved_at" TIMESTAMP(3),
    "exported_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "timesheets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "overtime_categories" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "multiplier" DOUBLE PRECISION NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "overtime_categories_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "timesheets_shift_id_key" ON "timesheets"("shift_id");

-- CreateIndex
CREATE INDEX "timesheets_organisation_id_care_home_id_work_date_idx" ON "timesheets"("organisation_id", "care_home_id", "work_date");

-- CreateIndex
CREATE INDEX "timesheets_user_id_work_date_idx" ON "timesheets"("user_id", "work_date");

-- CreateIndex
CREATE INDEX "overtime_categories_organisation_id_idx" ON "overtime_categories"("organisation_id");

-- CreateIndex
CREATE UNIQUE INDEX "overtime_categories_care_home_id_name_key" ON "overtime_categories"("care_home_id", "name");

