# GrowthPlug Care

*Enabling New Possibilities*

A multi-home care governance and compliance platform. Built from `GrowthPlug Care.docx` (the product specification) and the approved mockup, on the same Nx + NestJS + Prisma + PostgreSQL + Next.js architecture as `eaglesview360`.

Designed for people aged 30–50 who are not software specialists: plain language, large tap targets, a one-tap **larger text** switch, and a task-first home page for frontline staff.

## What is built

| Spec phase | Status |
|---|---|
| Phase 1 – Foundation: organisation → region → care home → department, users, invitations, sign-in, password reset, MFA (TOTP), sessions, roles and permissions with per-home scope, temporary and read-only access, audit trail, reference numbers, tasks, notifications, comments, secure evidence storage | **Done** |
| Phase 2.1 – Compliance management: register, categories, applicability per home, review scheduling, review → approval workflow, immutable review history, evidence rules, scoring | **Done** |
| Home Overview dashboard (live aggregation, drill-through links) | **Done** (compliance + tasks; other panels arrive with their modules) |
| Phase 2.2 – Audits and inspections: template builder (10 answer types, weights, critical questions, evidence rules, pass mark, versioning), scheduling across several homes, recurring audits, conduct with draft saving, automatic scoring, findings, review and approval | **Done** |
| Phase 3 – Incidents and events (configurable categories, escalation rules, six-step workflow), safeguarding (restricted, access-logged, confidential reporting, separate referral status), risk register (configurable scoring model, heat map, review cycle), complaints (deadlines, communication log, reopening) | **Done** |
| Phase 4 – Document control (versions, approval, publication, expiry, download history), policy acknowledgement, workforce compliance register (training, qualifications, registration, competency, supervision, appraisal; BudLearn port stubbed) | **Done** |
| Phase 5 – Home and group dashboards, 12 reports with CSV/Excel/PDF export, notification preferences and configurable escalation, AI compliance assistant (permission-filtered; rule-based fallback without `ANTHROPIC_API_KEY`) | **Done** |
| Phase 6 – Data import tooling (staging, approval, reconciliation, sign-off), end-to-end test suite (`npm run test:e2e`), deployment, UAT, migration and trial documents in `docs/` | **Done** (running migration and production deployment are manual steps) |
| Phase 7 operational modules, Phase 8 intelligence | Built (see `docs/UAT_PLAN.md`) |
| Resident care journey – configurable care forms with sub-forms and mandatory fields, pre-admission and admission assessments, individual assessment areas, care plan approval and monthly review | **Done** |
| Daily care – carer assignments, tailored daily records, shifts and handover, manager approval; optional AI tidying of notes (off by default) | **Done** |
| Schedules and timesheets – templates, staffing requirements and gaps, leave and availability, shift requests, clocking and breaks, timesheets and overtime, CSV payroll export, workforce overview and reports | **Done** (see limits below) |

## Applications

| App | Port | Who |
|---|---|---|
| `apps/api` | 4100 | REST API, prefix `/api/v1` |
| `apps/tenant` | 3100 | Care organisation staff |
| `apps/admin` | 3101 | GrowthPlug platform operators |

Ports differ from eaglesview360 (4000/3000/3001) so both can run side by side.

## Setup

```bash
cp .env.example .env
cp apps/tenant/.env.example apps/tenant/.env.local
cp apps/admin/.env.example apps/admin/.env.local
npm install --legacy-peer-deps

# local PostgreSQL role + database (matches DATABASE_URL in .env.example)
psql postgres -c "CREATE ROLE growthplug_care LOGIN PASSWORD 'growthplug_care' CREATEDB" \
              -c "CREATE DATABASE growthplug_care OWNER growthplug_care"

npm run db:generate
npm run migration:run
npm run db:seed          # local demo organisation "CarePlus Paradise"; prints the logins
```

`npm run db:reset` wipes the database in `.env`, re-applies migrations and re-seeds the demo data. For anything other than localhost it asks you to type the host first (`npm run db:reset -- --yes` skips the prompt).

Then in three terminals: `npm run dev`, `npm run tenant:dev`, `npm run admin:dev`. Tenant and admin builds need `API_BASE_URL` and `API_VERSION` (see their `.env.example`).

Without `SMTP_HOST`, emails are logged by the API instead of sent, so invitation and reset links appear in the API log.

## Demo logins

Password for every organisation user: `Welcome12345` (local seed only).

| Email | Sees |
|---|---|
| sarah.mitchell@careplusparadise.test | Everything (Organisation Administrator) |
| kemi.brown@careplusparadise.test | Compliance Manager, all homes |
| helen.carter@careplusparadise.test | Regional Manager, South East |
| david.okafor@careplusparadise.test | Care Home Manager, Oakfield House only |
| ade.bello@careplusparadise.test | Auditor: carries out the seeded audits |
| priya.nair@careplusparadise.test | Staff (carer), Oakfield House: own tasks, shifts, timesheets and assigned residents |
| joseph.mensah@careplusparadise.test | Second carer, Oakfield House |
| grace.wood@careplusparadise.test | Schedule Coordinator, Oakfield House |
| hannah.price@careplusparadise.test | HR Administrator |
| peter.lane@careplusparadise.test | Payroll Administrator |
| nadia.cole@careplusparadise.test | Deputy Manager, Oakfield House |
| amara.okoye@careplusparadise.test | Night carer, Oakfield House |
| lena.hart@careplusparadise.test | Carer, Willow Court |
| samuel.obi@careplusparadise.test | Carer, Elm Grove |

Platform console: `platform@growthplug.test` / `Platform12345`.

The demo schedule is dated around the day you seed: Oakfield House has shifts for both carers, worked shifts with timesheets at each stage, unfilled shifts, leave, a swap request and an attendance correction. On an existing demo organisation, `db:seed` changes no existing records; it adds the People section data (carers, care records, forms, handovers and schedule for the other homes) once. Use `db:reset` for a completely fresh set.

## AI note wording

Carers can ask for a rough care note or handover to be reworded, and choose whether to use the result. It is off unless `ANTHROPIC_API_KEY` is set **and** `CARE_NOTES_AI_ENABLED=true`. Read `docs/DATA_PROTECTION_NOTES.md` and get approval before turning it on for real residents. It is tested with a stand-in client only, not against the live API.

## Commands

```bash
npm run typecheck        # api + tenant + admin
npx nx run-many -t test  # unit tests
npm run build            # api
npm run tenant:build && npm run admin:build
```

## Design decisions worth knowing

- **Permissions are data, not role names.** Roles hold `resource:action` keys and are editable. A user holds a role at organisation, region or single-home scope, so one person can manage Home A, be read-only in Home B and have no access to Home C. Checked on the server on every request.
- **Isolation is enforced in the API**, not the UI: every query goes through `scopeToOrganisation`, and lists are narrowed to the user's homes. Cross-organisation reads return 404.
- **A file never makes a requirement compliant.** A review is submitted, then approved by a *different* person; only approval changes the status. Reviews are never overwritten.
- **Granting is bounded.** Nobody can hand out permissions they do not hold themselves, and the organisation always keeps at least one administrator.
- **Score** = compliant ÷ applicable. Not-applicable is excluded; not-assessed counts against the score.

## Not done yet / follow-ups

- Care and schedule: medication is a record, not an electronic administration chart. The default care forms are defined in code until a manager edits them. Carers' care and clinical records are limited to assigned residents, but anyone with `resident:view` still sees resident profiles across the home.
- Schedule: payroll is a CSV export; the mobile experience is the responsive web app; no automatic missed-clock-in alerts; no whole-week schedule templates; cover suggestions are rule based; incidents are not linked to shifts; staffing needs consider resident numbers, not dependency levels.
- Verified by automated API tests and scripted HTTP checks; the UI has been type-checked and production-built, but **not yet clicked through in a browser**.
- Corrective actions: raised automatically when an audit is approved (one per finding) and when a non-compliant or partly compliant review is approved; also raised by hand. Incidents and risks (phase 3) will raise them through the same `ActionRaisingService`.
- Audits: the PDF report has no embedded photos (evidence is listed by file name). Signature, rating scale (1 to 5) and "only ask when" conditions are built.
- Email is SMTP-only; evidence storage is local disk behind a `StorageProvider` port (add a cloud bucket for production).
- Infrastructure repo (`growthplug-care-infra`, Terraform and CI) is not created. No CI workflows yet.
- TOTP codes can be reused inside their 30-second window.

See `skills/` for how to work in this repo.

## Deployment

Development API on Render, production API on Cloud Run, both apps on Firebase Hosting. The workflows in
`.github/workflows` call the reusable ones in the sibling `growthplug-care-infra` repo; start with its
`docs/SETUP_CHECKLIST.md`. Uploads use private Cloudinary assets on the Render dev API (`STORAGE_PROVIDER=cloudinary`) and a private GCS
bucket (`STORAGE_PROVIDER=gcs`) on Cloud Run, since neither has a persistent disk, and the daily sweep is triggered over HTTP (`INTERNAL_CRON=false`).
