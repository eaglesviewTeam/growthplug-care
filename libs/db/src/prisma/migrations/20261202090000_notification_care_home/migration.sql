-- AlterTable
ALTER TABLE "notifications" ADD COLUMN     "care_home_id" TEXT;

-- CreateIndex
CREATE INDEX "notifications_user_id_care_home_id_read_at_idx" ON "notifications"("user_id", "care_home_id", "read_at");

