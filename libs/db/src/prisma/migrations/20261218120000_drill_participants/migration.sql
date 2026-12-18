CREATE TABLE "preparedness_participants" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "record_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "attended" BOOLEAN NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "preparedness_participants_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "preparedness_participants_record_id_user_id_key" ON "preparedness_participants"("record_id", "user_id");
CREATE INDEX "preparedness_participants_user_id_idx" ON "preparedness_participants"("user_id");

ALTER TABLE "preparedness_participants" ADD CONSTRAINT "preparedness_participants_record_id_fkey" FOREIGN KEY ("record_id") REFERENCES "preparedness_records"("id") ON DELETE CASCADE ON UPDATE CASCADE;
