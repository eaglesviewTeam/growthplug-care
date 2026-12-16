-- Inspection outcomes can be archived, never deleted
ALTER TABLE "inspection_outcomes" ADD COLUMN "archived_at" TIMESTAMP(3), ADD COLUMN "archived_by" JSONB;

-- Actions: risk assessment link and staff who need training
ALTER TABLE "corrective_actions" ADD COLUMN "risk_id" TEXT, ADD COLUMN "training_staff_ids" TEXT[] DEFAULT ARRAY[]::TEXT[];
UPDATE "corrective_actions" SET "training_staff_ids" = ARRAY[]::TEXT[] WHERE "training_staff_ids" IS NULL;
ALTER TABLE "corrective_actions" ALTER COLUMN "training_staff_ids" SET NOT NULL;
CREATE INDEX "corrective_actions_risk_id_idx" ON "corrective_actions"("risk_id");

-- CreateTable
CREATE TABLE "action_checklist_items" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "action_id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "completed_at" TIMESTAMP(3),
    "completed_by" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "action_checklist_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "action_sla_rules" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "risk_level" "risk_level" NOT NULL,
    "days" INTEGER NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "updated_by" JSONB,

    CONSTRAINT "action_sla_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "linked_urls" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" JSONB,
    "deleted_at" TIMESTAMP(3),
    "deleted_by" JSONB,

    CONSTRAINT "linked_urls_pkey" PRIMARY KEY ("id")
);

-- Risks: after-controls rating on the same grid, and duplication
ALTER TABLE "risks" ADD COLUMN "residual_likelihood" INTEGER, ADD COLUMN "residual_impact" INTEGER, ADD COLUMN "duplicated_from_id" TEXT;

-- CreateTable
CREATE TABLE "risk_categories" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT,
    "name" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" JSONB,
    "deleted_at" TIMESTAMP(3),
    "deleted_by" JSONB,

    CONSTRAINT "risk_categories_pkey" PRIMARY KEY ("id")
);

-- Audits: retakes and web links as evidence
ALTER TABLE "audits" ADD COLUMN "retake_of_id" TEXT;
ALTER TABLE "audit_answers" ADD COLUMN "evidence_urls" JSONB NOT NULL DEFAULT '[]';

-- Mock inspections can follow an official inspection
ALTER TABLE "cqc_assessments" ADD COLUMN "connected_outcome_id" TEXT;

-- Indexes and keys
CREATE INDEX "action_checklist_items_action_id_kind_sort_order_idx" ON "action_checklist_items"("action_id", "kind", "sort_order");
CREATE UNIQUE INDEX "action_sla_rules_organisation_id_risk_level_key" ON "action_sla_rules"("organisation_id", "risk_level");
CREATE INDEX "linked_urls_organisation_id_entity_type_entity_id_idx" ON "linked_urls"("organisation_id", "entity_type", "entity_id");
CREATE INDEX "risk_categories_organisation_id_care_home_id_idx" ON "risk_categories"("organisation_id", "care_home_id");
ALTER TABLE "action_checklist_items" ADD CONSTRAINT "action_checklist_items_action_id_fkey" FOREIGN KEY ("action_id") REFERENCES "corrective_actions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
