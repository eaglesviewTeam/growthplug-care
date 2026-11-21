-- AlterEnum
ALTER TYPE "audit_answer_type" ADD VALUE 'RATING_SCALE';
ALTER TYPE "audit_answer_type" ADD VALUE 'SIGNATURE';

-- AlterTable: a question can be shown only when an earlier question was answered a certain way.
ALTER TABLE "audit_questions" ADD COLUMN "visible_when_question_id" TEXT;
ALTER TABLE "audit_questions" ADD COLUMN "visible_when_value" TEXT;
