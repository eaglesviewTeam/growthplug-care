-- AlterTable
ALTER TABLE "compliance_reviews" ADD COLUMN     "identified_issues" TEXT,
ADD COLUMN     "next_review_date" TIMESTAMP(3),
ADD COLUMN     "recommended_actions" TEXT;

