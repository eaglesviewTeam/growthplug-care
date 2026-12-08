-- CreateEnum
CREATE TYPE "care_form_status" AS ENUM ('DRAFT', 'PUBLISHED', 'HIDDEN');

-- CreateTable
CREATE TABLE "care_form_categories" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT,
    "name" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "care_form_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care_forms" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT,
    "category_id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "stage" TEXT NOT NULL,
    "applicability" TEXT NOT NULL DEFAULT 'EVERY_RESIDENT',
    "status" "care_form_status" NOT NULL DEFAULT 'DRAFT',
    "version" INTEGER NOT NULL DEFAULT 0,
    "draft_definition" JSONB NOT NULL,
    "published_definition" JSONB,
    "published_at" TIMESTAMP(3),
    "published_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "care_forms_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "care_form_categories_organisation_id_care_home_id_idx" ON "care_form_categories"("organisation_id", "care_home_id");

-- CreateIndex
CREATE INDEX "care_forms_organisation_id_care_home_id_key_idx" ON "care_forms"("organisation_id", "care_home_id", "key");

-- AddForeignKey
ALTER TABLE "care_forms" ADD CONSTRAINT "care_forms_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "care_form_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- One live form per key for the organisation, and one per home. NULLs need their own index.
CREATE UNIQUE INDEX "care_forms_organisation_key" ON "care_forms" ("organisation_id", "key") WHERE "care_home_id" IS NULL AND "deleted_at" IS NULL;
CREATE UNIQUE INDEX "care_forms_home_key" ON "care_forms" ("organisation_id", "care_home_id", "key") WHERE "care_home_id" IS NOT NULL AND "deleted_at" IS NULL;

-- Existing organisations get the form builder permission on the roles that run care.
UPDATE "roles" SET "permissions" = array_append("permissions", 'clinical:configure')
WHERE "is_system" = true AND "key" IN ('organisation_administrator', 'care_home_manager', 'clinical_lead') AND NOT ('clinical:configure' = ANY("permissions"));
