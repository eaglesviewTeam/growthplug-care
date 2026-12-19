-- A policy quiz is now written for each person, so a version can have many.
DROP INDEX "document_quizzes_version_id_key";
ALTER TABLE "document_quizzes" ADD COLUMN "acknowledgement_id" TEXT,
ADD COLUMN "user_id" TEXT,
ADD COLUMN "audience" TEXT NOT NULL DEFAULT '';
CREATE INDEX "document_quizzes_version_id_idx" ON "document_quizzes"("version_id");
CREATE INDEX "document_quizzes_acknowledgement_id_created_at_idx" ON "document_quizzes"("acknowledgement_id", "created_at");
ALTER TABLE "document_quiz_attempts" ADD COLUMN "attempt_number" INTEGER NOT NULL DEFAULT 1;
