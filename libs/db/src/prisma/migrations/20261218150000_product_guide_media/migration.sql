-- CreateTable
CREATE TABLE "product_guide_images" (
    "id" TEXT NOT NULL,
    "guide_key" TEXT NOT NULL,
    "section_id" TEXT NOT NULL,
    "storage_key" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "caption" TEXT NOT NULL DEFAULT '',
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "uploaded_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_guide_images_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_guide_section_texts" (
    "id" TEXT NOT NULL,
    "guide_key" TEXT NOT NULL,
    "section_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "blocks" JSONB NOT NULL,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_guide_section_texts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "product_guide_images_guide_key_section_id_sort_order_idx" ON "product_guide_images"("guide_key", "section_id", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "product_guide_section_texts_guide_key_section_id_key" ON "product_guide_section_texts"("guide_key", "section_id");
