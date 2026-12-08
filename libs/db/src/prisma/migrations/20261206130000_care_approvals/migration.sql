-- CreateEnum
CREATE TYPE "care_change_request_status" AS ENUM ('OPEN', 'ACCEPTED', 'DECLINED');

-- AlterTable
ALTER TABLE "care_homes" ADD COLUMN     "allow_care_plan_self_approval" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "care_plan_change_requests" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "resident_id" TEXT NOT NULL,
    "care_plan_id" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "status" "care_change_request_status" NOT NULL DEFAULT 'OPEN',
    "requested_by_id" TEXT NOT NULL,
    "requested_by_name" TEXT NOT NULL,
    "requested_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decided_by_id" TEXT,
    "decided_by_name" TEXT,
    "decided_at" TIMESTAMP(3),
    "decision_note" TEXT,

    CONSTRAINT "care_plan_change_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "care_plan_change_requests_organisation_id_care_home_id_stat_idx" ON "care_plan_change_requests"("organisation_id", "care_home_id", "status");

-- CreateIndex
CREATE INDEX "care_plan_change_requests_care_plan_id_idx" ON "care_plan_change_requests"("care_plan_id");


-- Care plans are reviewed at least monthly: bring later review dates forward.
UPDATE "care_plans" SET "review_date" = date_trunc('day', now()) + interval '30 days'
WHERE "status" IN ('ACTIVE', 'UNDER_REVIEW') AND "deleted_at" IS NULL AND "review_date" > now() + interval '31 days';
