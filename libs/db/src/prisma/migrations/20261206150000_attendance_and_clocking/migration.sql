-- CreateTable
CREATE TABLE "attendance_records" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "shift_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "clock_in_at" TIMESTAMP(3),
    "clock_in_method" TEXT,
    "clock_out_at" TIMESTAMP(3),
    "clock_out_method" TEXT,
    "location_verified" BOOLEAN,
    "is_absent" BOOLEAN NOT NULL DEFAULT false,
    "needs_check" BOOLEAN NOT NULL DEFAULT false,
    "checked_by_id" TEXT,
    "checked_at" TIMESTAMP(3),
    "recorded_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "attendance_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendance_breaks" (
    "id" TEXT NOT NULL,
    "attendance_id" TEXT NOT NULL,
    "start_at" TIMESTAMP(3) NOT NULL,
    "end_at" TIMESTAMP(3),
    "is_paid" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "attendance_breaks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendance_corrections" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "shift_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "clock_in_at" TIMESTAMP(3) NOT NULL,
    "clock_out_at" TIMESTAMP(3) NOT NULL,
    "break_minutes" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "previous" JSONB,
    "status" "staff_request_status" NOT NULL DEFAULT 'PENDING',
    "requested_by_id" TEXT NOT NULL,
    "decided_by_id" TEXT,
    "decided_at" TIMESTAMP(3),
    "decision_note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attendance_corrections_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "attendance_records_shift_id_key" ON "attendance_records"("shift_id");

-- CreateIndex
CREATE INDEX "attendance_records_organisation_id_care_home_id_idx" ON "attendance_records"("organisation_id", "care_home_id");

-- CreateIndex
CREATE INDEX "attendance_records_user_id_idx" ON "attendance_records"("user_id");

-- CreateIndex
CREATE INDEX "attendance_breaks_attendance_id_idx" ON "attendance_breaks"("attendance_id");

-- CreateIndex
CREATE INDEX "attendance_corrections_organisation_id_care_home_id_status_idx" ON "attendance_corrections"("organisation_id", "care_home_id", "status");

-- CreateIndex
CREATE INDEX "attendance_corrections_shift_id_idx" ON "attendance_corrections"("shift_id");

-- AddForeignKey
ALTER TABLE "attendance_breaks" ADD CONSTRAINT "attendance_breaks_attendance_id_fkey" FOREIGN KEY ("attendance_id") REFERENCES "attendance_records"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Attendance and timesheet permissions for existing organisations' system roles.
UPDATE "roles" r SET "permissions" = ARRAY(SELECT DISTINCT unnest(r."permissions" || g.keys))
FROM (VALUES
  ('organisation_administrator', ARRAY['timesheet:view','timesheet:edit','timesheet:approve','timesheet:export','timesheet:configure']),
  ('care_home_manager', ARRAY['timesheet:view','timesheet:edit','timesheet:approve','timesheet:export','timesheet:configure']),
  ('deputy_home_manager', ARRAY['timesheet:view','timesheet:edit','timesheet:approve']),
  ('regional_manager', ARRAY['timesheet:view','timesheet:export'])
) AS g(key, keys)
WHERE r."is_system" = true AND r."key" = g.key;

-- The rota coordinator, HR and payroll roles for existing organisations.
INSERT INTO "roles" ("id", "organisation_id", "key", "name", "description", "is_system", "permissions", "created_at", "updated_at")
SELECT gen_random_uuid(), o."id", g.key, g.name, g.description, true, g.keys, now(), now()
FROM "organisations" o
CROSS JOIN (VALUES
  ('rota_coordinator', 'Rota Coordinator', 'Creates rotas and allocates shifts.', ARRAY['rota:view','rota:create','rota:edit','rota:submit','timesheet:view','user:view','careHome:view','department:view','dashboard:view']),
  ('hr_administrator', 'HR Administrator', 'Looks after employee, contract and absence information.', ARRAY['rota:view','timesheet:view','timesheet:configure','workforce:view','workforce:create','workforce:edit','user:view','careHome:view','department:view','dashboard:view']),
  ('payroll_administrator', 'Payroll Administrator', 'Exports approved timesheets for payroll.', ARRAY['timesheet:view','timesheet:export','timesheet:configure','careHome:view','dashboard:view'])
) AS g(key, name, description, keys)
WHERE NOT EXISTS (SELECT 1 FROM "roles" r WHERE r."organisation_id" = o."id" AND r."key" = g.key);
