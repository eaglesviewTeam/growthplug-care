# Production deployment checklist

For the CarePlus Paradise launch (spec 6.4). Work down the list in order. Tick a box only when you have seen it work, and write the
date and your name beside anything that needs a record. Where this repo does not hold the answer, the sibling repo
`growthplug-care-infra` does: start with its `docs/SETUP_CHECKLIST.md` (accounts, secrets, GitHub environments).

| Part of the system | Development | Production |
|---|---|---|
| API | Render, `growthplug-care-api` (`render.yaml`, branch `develop`) | Cloud Run (Terraform in `growthplug-care-infra/api/scripts/terraform`) |
| Tenant app (people at the care homes) | Firebase Hosting site `growthplug-care-dev` | Firebase Hosting site `growthplug-care` |
| Admin app (GrowthPlug staff) | Firebase Hosting site `admin-growthplug-care-dev` | Firebase Hosting site `admin-growthplug-care` |
| Database | Managed PostgreSQL (development) | Managed PostgreSQL (production), pooled `DATABASE_URL` and direct `DIRECT_URL` |
| Files | Cloudinary, private assets (`STORAGE_PROVIDER=cloudinary`) | Private GCS bucket (`STORAGE_PROVIDER=gcs`) |
| Email | SMTP | SMTP |

Changes reach `develop` first; `main` is merged by a person and deploys production through the `Deployment | Production`
workflow, which should require a reviewer.

## 1. Production environment is configured

- [ ] GCP project, Firebase project, Terraform state bucket and service accounts exist (`SETUP_CHECKLIST.md` sections 1 and 2).
- [ ] All production secrets are in Secret Manager: `APP_NAME`, `API_BASE_URL`, `TENANT_URL`, `ADMIN_URL`, `CORS_ORIGIN`,
      `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `ENCRYPTION_SECRET`, `CRON_SECRET`, `SMTP_*`.
- [ ] `ENCRYPTION_SECRET` is written down in the password manager. It can never change: stored authenticator (MFA) seeds
      cannot be read with a different value.
- [ ] `STORAGE_PROVIDER=gcs` with `GCS_BUCKET` set, and the bucket is private (no public access, no public listing).
- [ ] `INTERNAL_CRON=false` on Cloud Run, because the scheduled jobs are called over HTTP (section 6).
- [ ] `ANTHROPIC_API_KEY` is set **only if** the organisation wants the AI assistant to use a language model. Without it the
      assistant answers in its simpler rule-based mode. Record the decision.
- [ ] `CARE_NOTES_AI_ENABLED` is `false` unless the data protection officer has approved sending care note text to the
      provider (data protection notes).
- [ ] Before migrating an existing database, tell the client: the care and schedule migrations add permissions to existing system
      roles, add the Schedule Coordinator, HR Administrator and Payroll Administrator roles, bring care plan review dates forward to
      monthly, and carers then see care records only for residents assigned to them (assign carers first).
- [ ] The production GitHub environment requires a reviewer, and `GH_PAT`, `GCP_SERVICE_KEY`, `FIREBASE_SERVICE_KEY` are set.
- [ ] `.firebaserc` points at the right project and sites (it currently names the shared `eaglesview360-b81f9` project:
      confirm that is intended).
- [ ] The `develop` and `main` branches exist, and `main` is protected.

## 2. Database is migrated

Never run these from a laptop with the production URL in a shell that also runs tests. The e2e script
(`npm run test:e2e`) refuses any database that is not the local `growthplug_care_e2e`.

- [ ] A backup (section 8) was taken and a restore was proven **before** the first migration.
- [ ] Migrations are applied in timestamp order with `npx prisma migrate deploy` (the Cloud Run release workflow does this).
      They are hand-written SQL in `libs/db/src/prisma/migrations`; do not use `prisma migrate dev`.
- [ ] The latest migration folder in the repo is the last one applied. List them with `npx prisma migrate status`.
- [ ] Built-in roles exist for the organisation, including **Safeguarding Lead**. (The migrations add the new permissions to
      existing built-in roles; new organisations get roles from `SYSTEM_ROLES` when they are created.)
- [ ] The platform administrator exists: `SEED_ADMIN_EMAIL=… SEED_ADMIN_PASSWORD=… npm run db:seed:prod` once, against production.
- [ ] **The demo seed (`npm run db:seed`) was not run.** It only runs against a local database and creates fake people with a
      shared password.

## 3. Initial organisational structure is created

Follow `docs/MIGRATION_RUNBOOK.md` for the loading order and sign-off. In short:

- [ ] Organisation "CarePlus Paradise" created from the admin console, package set (Full Platform if the AI assistant is wanted),
      first administrator invited.
- [ ] Regions, then care homes, then departments exist (Administration → Regions, Care homes, Departments).
- [ ] Compliance categories and the compliance register are loaded.
- [ ] Incident categories and escalation rules are reviewed (Incidents → Settings). Critical incidents with **no** rule still
      alert the home manager and everyone who can close incidents: add a rule to name specific people.
- [ ] Risk scoring model reviewed (Risk management → Settings) before risks are imported, so imported scores use it.
- [ ] Document categories and training courses are created (Policies & documents → Settings, Workforce → Courses).
- [ ] Notification and escalation rules are reviewed (Administration → Escalation).

## 4. Users are invited and permissions validated

- [ ] People are loaded with the importer (people import creates them **invited, with no password and no email**) or invited by hand.
- [ ] Invitations are sent from Administration → People only when go-live is confirmed, so nobody gets an email early.
- [ ] Every home manager, regional manager, group manager, compliance manager, auditor and a sample of staff can sign in.
- [ ] MFA is switched on for the organisation administrator and for everyone who can approve, close or read safeguarding.
- [ ] Permission spot checks (use the UAT plan scripts in `docs/UAT_PLAN.md`):
  - [ ] A staff member sees only their own tasks, My training, notifications and what they were given.
  - [ ] A home manager sees only their home. A regional manager sees only their region.
  - [ ] **Only the people named as safeguarding leads** hold `safeguarding:view`. Everyone else gets "no permission" and the
        dashboard shows no safeguarding tile.
  - [ ] The last organisation administrator cannot be removed.
- [ ] `npm run test:e2e` passed against the release commit (section 9).

## 5. Documents and files are uploaded

- [ ] Policies and procedures are imported as metadata (Administration → Data import → Policies and documents), then the
      files are attached from each document page, then published. Imported documents do **not** ask staff to acknowledge.
- [ ] Staff acknowledgement is started deliberately, per document, once the audience is checked.
- [ ] A test upload and download works from a real browser (a private file is only fetched with a signed-in session).
- [ ] The uploads limit (`MAX_UPLOAD_MB`, 15 by default) suits the largest policy file.

## 6. Notification providers and scheduled jobs

- [ ] SMTP credentials are set and a test message arrives (invite one test user, or reset a test password). Without
      `SMTP_HOST`, email is only written to the log.
- [ ] In-app notifications work for a test user and respect their preferences (profile menu → Notification settings).
- [ ] **All scheduled jobs are configured (17).** On Cloud Run and Render the in-process timers are off (`INTERNAL_CRON=false`),
      so each job is called over HTTP with the shared secret. Every call is `POST {API_BASE_URL}/api/v1/cron/<name>` with the
      header `x-cron-secret: <CRON_SECRET>`. Wake a sleeping Render service by calling `/api/v1/health` first (see
      `.github/workflows/cron-development-sweep.yml`). The list below was taken from `grep "Post('.*-sweep'" apps/api/src`; if a
      sweep is added later, add a row here.

| # | Job | Path | What it does | In-process time (UTC) used as the suggested time |
|---|---|---|---|---|
| 1 | Insights | `/cron/insights-sweep` | Regenerates insights and the month's benchmark snapshot | 05:30 |
| 2 | Compliance | `/cron/compliance-sweep` | Review reminders, overdue escalation, action escalation | 06:00 |
| 3 | Maintenance | `/cron/maintenance-sweep` | Raises planned jobs when a schedule comes due; warranty and service-due reminders | 06:10 |
| 4 | Housekeeping | `/cron/housekeeping-sweep` | Turns due cleaning schedules into checks and tasks; tells the home manager about checks left undone | 06:15 |
| 5 | Residents | `/cron/resident-sweep` | Reminds key worker and home manager before a deprivation of liberty authorisation ends (generic wording only) | 06:20 |
| 6 | Continuity | `/cron/continuity-sweep` | Plan review, test and preparedness check reminders, once per due date | 06:25 |
| 7 | Complaints | `/cron/complaint-sweep` | Acknowledgement and response deadline reminders | 06:30 |
| 8 | Risks | `/cron/risk-sweep` | Risk review reminders and tasks | 06:30 |
| 9 | Transport | `/cron/transport-sweep` | Vehicle MOT, tax, insurance and service dates, reminded at 60, 30 and 7 days and on the day | 06:35 |
| 10 | Care | `/cron/care-sweep` | Moves care plans past their review date to "review due"; one task and reminder per review (no resident names) | 06:40 |
| 11 | Documents | `/cron/document-sweep` | Review due, expiry, acknowledgement reminders and escalation | 06:45 |
| 12 | Business | `/cron/business-sweep` | Keeps contract and licence status in date, reminds owners of milestones once, flags overspends | 06:50 |
| 13 | Procurement | `/cron/procurement-sweep` | Chases deliveries that have not arrived and approvals that have waited too long | 06:55 |
| 14 | Workforce | `/cron/workforce-sweep` | Training, registration, competency, supervision and appraisal expiry reminders | 06:45 |
| 15 | Escalation | `/cron/escalation-sweep` | Applies the configured escalation rules to overdue work | 07:00 |
| 16 | Intelligence | `/cron/intelligence-sweep` | Reminds editors about updates unseen for a week and updates taking effect within 30 days | 06:05 |
| 17 | Catering | `/cron/catering-sweep` | Evening: tells the home manager when a published menu's kitchen checks were not logged today | 17:30 |

Run the escalation sweep **after** the others so overdue items found that morning are included. All jobs are safe to run twice in
a day: reminders are recorded and not repeated.

- [ ] `growthplug-care-infra/api/scripts/terraform/scheduler.tf` creates one Cloud Scheduler job per sweep (all 17, staggered by
      minute from the hour in `sweep_schedule`). Add a name to `local.sweeps` there when the API gains a new sweep. The
      development workflow `cron-development-sweep.yml` calls the same 17; its schedule is commented out until the dev API is set up.
- [ ] Each job was run once by hand and returned HTTP 200 (`curl -X POST … -H "x-cron-secret: …"`). A wrong or missing secret
      returns 403. The e2e suite checks both for the six original sweeps; run the rest by hand.

## 7. Security checks

- [ ] The API only answers over HTTPS and `CORS_ORIGIN` lists exactly the two Firebase origins, nothing broader.
- [ ] Throttling is on (300 requests per minute per address) and login lockout works (5 wrong passwords).
- [ ] No secret is in the repository, a workflow file or a log. `.env` is not committed. Run a secret scan on the release commit.
- [ ] `npm audit --omit=dev` has been read and every high or critical finding is fixed or accepted in writing.
- [ ] File downloads are authenticated (try a download URL in a signed-out browser: it must fail).
- [ ] Safeguarding evidence checks (from the e2e suite): someone with `evidence:view` but no `safeguarding:view` cannot list or
      download a file linked to a case.
- [ ] Notifications and tasks carry no names or case detail for safeguarding, complaints or incidents.
- [ ] Cross-organisation isolation passed (`11-isolation-and-boundaries` in the e2e suite).
- [ ] Platform administrator and organisation administrator accounts use strong, unique passwords and MFA.
- [ ] A penetration test or independent review is booked or has been waived in writing by the client.

### Resident, clinical and intelligence data (phases 7 and 8)

- [ ] `docs/DATA_PROTECTION_NOTES.md` has been read by the client's data protection lead, and the open items in it have owners.
- [ ] `ENCRYPTION_SECRET` is the production value from the start: resident NHS numbers are encrypted with it and cannot be read
      if it changes.
- [ ] Only the roles that need them hold `resident:*` and `clinical:*`. Check the roles screen: staff members hold
      `resident:view` and limited `clinical` (view, create) by default, and read-only reviewers and auditors hold neither.
- [ ] Resident files (linked to a Resident, Care plan or Assessment) are not visible in the evidence list for someone without
      `resident:view` or `clinical:view` (covered by `14-residents-and-care` in the e2e suite).
- [ ] The kitchen role (`catering:view` only) sees dietary lists with a first name, initial, room and diet, nothing more.
- [ ] `ANTHROPIC_API_KEY` is **unset** unless the client has approved sending the fields listed in the data protection notes to
      the provider. Without it the assistant, classification, plans and reports use fixed rules and wording.
- [ ] Infection outbreaks hold counts only. Do not add named residents to outbreak notes, and brief managers accordingly.

## 8. Backups and monitoring

- [ ] **Database backups** are on: daily automated backup with point-in-time recovery where the provider offers it, kept for at
      least 30 days. A restore into a scratch database was tested and the restored data opened in the app.
- [ ] **File backups**: the GCS bucket has object versioning and a retention policy. Cloudinary assets are covered by the
      provider's backup or exported weekly (record which).
- [ ] The Terraform state bucket has versioning on.
- [ ] **Uptime monitoring** calls `GET /api/v1/health` every minute and pages a named person when it fails twice.
- [ ] **Error alerting**: Cloud Run error-rate and 5xx alerts go to a monitored mailbox. Sentry or the equivalent is connected if
      the client wants it.
- [ ] **Cost and quota alerts** exist for Cloud Run, the database and file storage.
- [ ] Log access: the people who can read production logs are listed. Logs must not contain request bodies.

## 9. Release gates (run on the release commit)

```bash
npm run typecheck
npx nx run-many -t test            # unit tests
npm run test:e2e                   # end-to-end suite against a scratch local database
npm run build && npm run tenant:build && npm run admin:build
```

- [ ] All four commands pass. The e2e command prints which tests were skipped because a feature was missing: there must be none.
- [ ] The release notes list the migrations in this release.

## 10. Training and approval to go live

- [ ] User training sessions are done for each group in `docs/UAT_PLAN.md` and attendance is recorded.
- [ ] UAT is signed off by the client (`docs/UAT_PLAN.md`, sign-off table).
- [ ] The data migration is signed off (`docs/MIGRATION_RUNBOOK.md`, sign-off template).
- [ ] The client has approved production access in writing: name, date.
- [ ] The trial period plan (`docs/TRIAL_PERIOD.md`) is agreed, with named owners for support and defects.
- [ ] A rollback plan is written: the previous Cloud Run revision is kept, and the database is restored from the pre-release
      backup only if a migration cannot be fixed forward.

## Go-live record

| Item | Value |
|---|---|
| Release commit | |
| Migrations applied up to | |
| Deployed by / date | |
| Approved by (client) / date | |
| Backup verified by / date | |
| Monitoring verified by / date | |
