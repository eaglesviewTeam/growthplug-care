# Data protection notes: resident, clinical and safeguarding data

For the client's data protection officer (DPO) and for the project's own review. This is a description of what the system
**does today**, checked against the code and the end-to-end tests, followed by the things it does **not** do and that a DPO must
decide. It is not legal advice and it does not replace a data protection impact assessment (DPIA).

Where a statement is tested, the test file is named (all in `apps/api/test/e2e/`). Run them with `npm run test:e2e`.

## 1. What personal data the system holds

| Area | Data | Sensitivity |
|---|---|---|
| Residents | Name, preferred name, date of birth, gender, NHS number, GP, funding, previous address, allergies, medical conditions, mobility, communication needs, religion, cultural needs, mental capacity and deprivation-of-liberty (DoLS) status, resuscitation status, room, key worker, next of kin and attorney contacts, record entries | Health data (special category) and other sensitive detail |
| Clinical | Care plans, risk assessments (falls, pressure ulcer, nutrition, pain and others), observations (vitals, weight, fluids, food, bowel, mood, repositioning, blood glucose), reviews | Health data (special category) |
| Safeguarding | Concern, the person involved, risk assessment, referrals, investigation notes, who raised it (optionally confidential) | Highly sensitive; may include special category data |
| Complaints and incidents | Complainant contact details, descriptions, people involved and witnesses | Personal data; may include health data |
| Catering | Dietary needs, allergens, texture and fluid levels | Health data (derived from the resident record) |
| Infection control | Outbreak counts by type and area | Aggregate counts only, no named people |
| Workforce | Training, qualifications, professional registrations, driving licences, competency, supervision and appraisal dates | Personal data (employment) |
| Transport | Trips with passenger counts, wheelchair counts and resident references | Personal data |
| Schedule, attendance and absence | Shifts, clock-in and clock-out times, breaks, leave and sickness (the type of absence and an optional note), availability, contracted hours and hourly rate, timesheets | Personal data (employment); sickness is health data |
| People using the system | Name, work email, phone, job title, sign-in history, sessions, audit trail of actions | Personal data (employment) |

## 2. Controls implemented

### 2.1 Access control

- **Permissions are data and are checked on the server for every request**, per care home. Roles hold `resource:action` keys
  (for example `resident:view`, `clinical:approve`, `safeguarding:view`). A user can hold a role for one home, a region or the
  whole organisation, read-only, or for a limited time (expired assignments stop working immediately).
- **Cross-organisation isolation**: every record has an organisation and every query is scoped to the caller's. Another
  organisation gets "not found" on every read and write. Tested for every Phase 7 and 8 list and detail endpoint
  (`19-isolation-phase-7-8`), and for the earlier modules (`11-isolation-and-boundaries`).
- **Other homes** get "not found" rather than "forbidden", so the existence of a record is not confirmed.
- **Resident data requires `resident:view`; clinical data requires `clinical:view`**; both are refused to people without them on
  every route, including sub-pages, search, dashboards and exports (`14-residents-and-care`). Resident changes are split by
  permission: edit, assign (rooms, admission), close (discharge, readiness override).
- **Safeguarding is restricted separately** (`safeguarding:view`), by home, with 404 for cases a person cannot see and a
  confidential-reporter option that hides the reporter from everyone who cannot assign leads (`05-safeguarding`).
- **Separation of duties** is enforced by the system: the author of a care plan, continuity plan, improvement plan or supplier
  cannot approve it; the person who did maintenance work or a cleaning check cannot verify it; the uploader of a data import
  cannot approve or sign it off; a person cannot approve their own purchase request; the investigator cannot review their own
  incident.
- **Minimum data for specific roles**: the kitchen's dietary list shows only a first name and initial, the room and the diet
  (`15-operations`). Infection outbreaks are counts, with no field for names.
- **Sign-in**: password policy, lockout after repeated wrong passwords, optional MFA (authenticator app), sessions stored in the
  database and checked on every request so a deactivated user or revoked session loses access at once, rate limiting.

### 2.2 Logging and audit

- **Resident access history** (`ResidentAccessEntry`): every view of a record, change, status change, room move, contact change,
  entry viewed or added, and evidence viewed, downloaded or added, with who and when. It holds **no resident detail**, only the
  action and the record reference. Visible to people who may read the resident. Tested.
- **Safeguarding access history** (`SafeguardingAccessEntry`): the same for cases, readable only by people who can assign leads
  or configure safeguarding.
- **General audit log** (append-only: the database layer refuses updates and deletes). Metadata carries references and status
  changes, not narrative text or names.
- **Activity log visibility is restricted by record type**: entries about safeguarding cases need `safeguarding:view`; entries
  about residents need `resident:view`; entries about care plans, assessments and observations need `clinical:view` for the
  home. (This was a gap found by the Phase 7 e2e run and fixed in `apps/api/src/audit/audit.controller.ts`.)
- Dietary list and resident record reads write an access entry.
- Assistant questions and answers are stored with the records they used (`AssistantInteraction`) so answers can be reviewed.

### 2.3 Encryption and storage

- **NHS numbers are encrypted at rest** (AES-GCM with `ENCRYPTION_SECRET`), validated with the modulus 11 check, shown masked
  (`*** *** 1234`) to everyone except people who can edit the record (`14-residents-and-care`). Authenticator (MFA) seeds use the
  same mechanism; passwords are hashed; invitation and reset tokens are stored as SHA-256 hashes.
- **All traffic** should be HTTPS (platform configuration; see the deployment checklist). The API sets standard security
  headers.
- **Files** are stored in private Cloudinary assets (development) or a private GCS bucket (production) and are only served
  through authenticated, permission-checked endpoints, never by public link.
- **Other resident fields (name, date of birth, conditions and so on) are not encrypted by the application.** They rely on the
  database provider's encryption at rest. See open item O5.

### 2.4 Evidence (file) restrictions

- Files linked to a **Resident, Care plan or Assessment** are listed, downloaded, verified or archived only by people with
  `resident:view` or `clinical:view` for that home; files linked to a **safeguarding case** only by people with
  `safeguarding:view`; **document files** are served only through the documents endpoints with the document's own rules.
  Linking a file to a restricted record is itself permission-checked. Tested (`05-safeguarding`, `14-residents-and-care`).

### 2.5 Notification and task minimisation

- Notifications, reminders, tasks and audit entries about residents, safeguarding, complaints, incidents, outbreaks and
  transport use **fixed generic wording and a reference**, and link to a page that checks permission. They never contain names,
  readings, diagnoses, concern categories, complainant names or counts of affected people. Tested for each module.
- Email follows the same rule and also respects each person's notification preferences (some categories are locked on).

### 2.6 AI and automation exclusions

- **No language model is required.** With no `GEMINI_API_KEY`, the assistant, evidence classification, improvement plans and
  management reports use fixed rules and wording. Tests run in this mode (`18-intelligence`).
- **The assistant has no tool for safeguarding, residents or clinical records.** It reads policies, compliance, audit findings,
  overdue actions and incident **counts**, filtered by the asking person's permissions, and cites the records it used. It cannot
  approve, close, change or decide anything.
- **Evidence classification never processes files linked to restricted records** (Resident, Care plan, Assessment, Safeguarding
  case, Document version). When a key is set, only the file name, title, description and category go to the provider, not the
  file content.
- **Improvement plans and management reports use counts and figures only** for incidents, complaints and risks; report
  narrative from a model is validated so it cannot introduce numbers that are not in the figures. They are marked as drafts.
- **Help with the wording of care notes is the one feature that sends clinical free text to the provider**, and it is off
  unless `GEMINI_API_KEY` is set **and** `CARE_NOTES_AI_ENABLED=true`. It sends only the note the carer is writing, when
  they ask. The chosen resident's first, last and preferred names and anything shaped like an NHS number are swapped for
  placeholders first. **Everything else in the note is sent as typed**, including health detail, other people's names and
  misspelt or shortened forms of the resident's name. If the model declines, the provider may retry on another of its own
  models. The suggestion is not saved unless the carer accepts it and saves the record; one that introduces a new number is
  discarded. The request is recorded (who and which resident, never the text). Tested in `care-notes.service.spec.ts`.
- Prompts treat stored text as data, not instructions, to reduce prompt-injection risk.
- **Insights** are advice: nothing is changed until a person converts or accepts one, and an insight is visible only to people
  who may see the records it is based on (`13-insights`).

### 2.7 Working time

- Where a home switches on location checking, the position sent when clocking is compared with the home's and **only the
  yes or no result is stored**, never coordinates. Clocking still works if the position is refused; the record is then held
  for a manager to check.
- Notifications about absence say only that an absence or request is waiting, never its type or note. Absence types are
  visible to people with `rota:view` in that home.
- Attendance corrections need a second person, and keep what the record said before.

### 2.8 Data import (migration)

- Safeguarding data cannot be imported. People are imported as invited with no password and no email is sent. Imports need two
  different people, are all-or-nothing per batch, and are logged. Imported records are marked as created by "Data import".

## 3. Open items for the DPO to review

These are not implemented or not decided in the system. None should be assumed to be covered.

| # | Item | What exists today | What needs deciding or doing |
|---|---|---|---|
| O1 | **Retention and deletion** | Records are soft-deleted where deletion exists; the audit log and access histories are append-only and never purged. There is **no retention schedule and no automated deletion or anonymisation** of residents, care records, safeguarding cases, complaints, incidents, assistant history or evidence files. | Agree retention periods per record type (care records, safeguarding, complaints, HR, audit logs, backups), who may delete, and how deletion reaches backups and stored files. Then build it. |
| O2 | **Subject access, rectification, erasure and portability** | Records can be viewed and corrected by authorised users. There is **no resident- or person-level export** that gathers everything held about one individual, and no workflow to log a request and its deadline. | Define the process and owner; add an export for one person (record, plans, observations, entries, access history excluding other people's data) and redaction rules (confidential reporters, third parties). |
| O3 | **DPIA** | None in the repository. This document lists controls, not a risk assessment. | Complete a DPIA before go-live covering resident, clinical and safeguarding data, the AI features, the importer, and transfers to Cloudinary, Google Cloud, the database host, the email provider and (if used) Gemini (Google). |
| O4 | **Lawful basis and special category conditions** | Not recorded in the system. | Document the lawful basis and the Article 9 condition for each purpose (care provision, safeguarding, regulatory compliance, workforce), and the basis for sharing with regulators and local authorities. Check whether consent is relied on anywhere (for example for photographs or family access). |
| O5 | **Encryption of other fields** | Only NHS numbers (and MFA seeds) are encrypted by the application. | Decide whether names, dates of birth, medical conditions and safeguarding text need field-level encryption, and confirm the database and storage providers encrypt at rest and in transit, with keys under the client's control. |
| O6 | **Default access for staff** | The built-in Staff Member role holds `resident:view` and `clinical:view`/`create` at their home, so every member of staff at a home can open resident records (NHS number masked, no edit) and clinical records. Auditors and read-only reviewers hold neither. | Decide whether "all staff at the home" is acceptable or whether residents should be visible only to care and management roles, and adjust roles before go-live. |
| O7 | **Who may export** | Export permissions are separate (`report:export`, `resident:export`), and reports contain counts and register data, not narrative. | Confirm who should hold export rights and whether exports need their own logging beyond the audit log entry. |
| O8 | **Third-party processors** | Cloudinary or GCS (files), the database provider, SMTP provider, hosting (Render, Cloud Run, Firebase) and, if enabled, Gemini (Google) (which receives care note text if help with wording is switched on). | Data processing agreements, locations (UK/EEA), sub-processors, and a decision on enabling the AI provider. If enabled, check that staff do not put resident names in file names or titles, because those are sent for classification. |
| O9 | **Personal data in free text** | Staff can type anything into descriptions, comments and record entries. Restrictions work by record type, not by content. | Staff guidance and training on what not to write in titles, comments, file names, activity threads and complaint or incident descriptions. |
| O10 | **Breach handling** | The audit log and access histories support investigation. There is no automated breach detection or alerting on unusual access. | Define the breach procedure and decide whether alerts on bulk access or out-of-hours access are needed. |
| O11 | **Transport and catering lists** | Trips store resident references for allocated passengers; the kitchen list shows first name and initial. | Confirm both are proportionate, and whether a trip's resident list should be deleted after the trip. |
| O12 | **Anonymised analytics** | Benchmarks, insights and dashboards use counts and rates, and small groups are not specially suppressed. | Decide on a minimum group size before showing rates for very small homes or categories. |
| O13 | **Retention of imports** | Uploaded rows are kept in the batch for reconciliation and are not purged. | Decide how long import files and staged rows are kept after sign-off, and purge them (they may hold personal data). |
| O14 | **Independent testing** | Automated tests cover access control and isolation. No penetration test has been done. | Commission one before go-live (see the deployment checklist). |

## 4. How to check the controls yourself

Use `docs/UAT_PLAN.md`, section "Data protection acceptance" (D1 to D15), with a tester who holds no resident, clinical or
safeguarding permission and one who does. The automated checks that back each control are listed in section 2 above.
