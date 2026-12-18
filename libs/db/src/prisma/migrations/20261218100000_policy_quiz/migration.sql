-- Policy reading: record that the end of the text was reached, and the quiz badge.
ALTER TABLE "document_acknowledgements"
  ADD COLUMN "read_to_end_at" TIMESTAMP(3),
  ADD COLUMN "quiz_passed_at" TIMESTAMP(3),
  ADD COLUMN "quiz_best_percent" INTEGER;

-- CreateTable
CREATE TABLE "document_quizzes" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "version_id" TEXT NOT NULL,
    "questions" JSONB NOT NULL,
    "provider" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "document_quizzes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "document_quiz_attempts" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "quiz_id" TEXT NOT NULL,
    "acknowledgement_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "correct_count" INTEGER NOT NULL,
    "total_questions" INTEGER NOT NULL,
    "percent" INTEGER NOT NULL,
    "passed" BOOLEAN NOT NULL,
    "answers" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "document_quiz_attempts_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "document_quizzes_version_id_key" ON "document_quizzes"("version_id");
CREATE INDEX "document_quiz_attempts_acknowledgement_id_idx" ON "document_quiz_attempts"("acknowledgement_id");
CREATE INDEX "document_quiz_attempts_organisation_id_user_id_idx" ON "document_quiz_attempts"("organisation_id", "user_id");

ALTER TABLE "document_quizzes" ADD CONSTRAINT "document_quizzes_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "document_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "document_quiz_attempts" ADD CONSTRAINT "document_quiz_attempts_quiz_id_fkey" FOREIGN KEY ("quiz_id") REFERENCES "document_quizzes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "document_quiz_attempts" ADD CONSTRAINT "document_quiz_attempts_acknowledgement_id_fkey" FOREIGN KEY ("acknowledgement_id") REFERENCES "document_acknowledgements"("id") ON DELETE CASCADE ON UPDATE CASCADE;
