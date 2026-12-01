-- CreateTable
CREATE TABLE "framework_item_versions" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "item_type" TEXT NOT NULL,
    "item_id" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "snapshot" JSONB NOT NULL,
    "changed_by_id" TEXT,
    "changed_by_name" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "framework_item_versions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "framework_item_versions_organisation_id_item_type_item_id_idx" ON "framework_item_versions"("organisation_id", "item_type", "item_id");

-- CreateIndex
CREATE UNIQUE INDEX "framework_item_versions_item_type_item_id_version_key" ON "framework_item_versions"("item_type", "item_id", "version");

