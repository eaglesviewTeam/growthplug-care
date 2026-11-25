# Data migration runbook: Zion Care

How Zion Care's existing information is moved into GrowthPlug Care (spec 6.1). It uses the **Data import** screen
(Administration → Data import, `/administration/imports`) and nothing else: no one edits the production database by hand.

## The principles

- **Two people for every load.** The person who uploads a file cannot approve it and cannot sign it off. The system enforces this.
- **Stage first.** Everything is rehearsed in the *development* environment with the client's real files (or a copy with the
  names scrambled) before production is touched. Production loads repeat the approved development load.
- **Nothing is sent.** Importing never sends an email, never creates a task, never raises an escalation, never asks anyone to
  acknowledge a policy. People are loaded as *invited* with no password.
- **All or nothing.** Each batch is written in one transaction. If anything fails, nothing from that batch is saved.
- **Every row accounted for.** At the end, rows in the file = rows imported + rows left out (with a reason for each one), and
  that is compared with the total the client says they sent.
- **Safeguarding records are never imported.** They are entered by authorised safeguarding leads inside the system.
- Imported records are marked as created by "Data import" and each one has an entry in the audit log (`<entity>.imported`,
  with the batch id). The batch itself keeps its own history (uploaded, checked, sent for approval, approved, imported, signed off).

## Who does what

| Role | Who | Does |
|---|---|---|
| Migration lead | GrowthPlug delivery | Owns the plan, uploads files, fixes mappings, produces the exception reports |
| Client data owner | Zion Care (named in the plan) | Supplies the files, corrects exceptions, states the expected totals, validates in staging |
| Approver | A second GrowthPlug or Zion Care person with `dataImport:approve` | Approves each batch, runs the import, signs off |
| Organisation administrator | Zion Care | Confirms the structure and the people at the end |

Only the organisation administrator role (and a role you create with the three `dataImport` permissions held organisation-wide)
can use the import screens. The person approving must not be the person who uploaded.

## The ten steps

| # | Step | Where / how | Owner | Done when |
|---|---|---|---|---|
| 1 | **Receive client data** | Secure transfer only. Record the file names, dates and who sent them in the sign-off sheet below. Store files in the restricted project folder, never in email. | Migration lead | Every file listed, with a record count the client states ("expected total") |
| 2 | **Review source formats** | Open each file. Note columns, date formats, codes used for homes and regions, how people are identified (email), duplicate rows, free text that is really a list. | Migration lead | A one-page note per file of what needs cleaning |
| 3 | **Map source fields to GrowthPlug Care** | Download the template for the record type (Data import → Start an import → Download template). Match the client's columns to the template's. Spreadsheet work stays in the spreadsheet; the screen also lets you pair any differently named column with the right field. | Migration lead + client data owner | Each file has a mapping that covers every required column |
| 4 | **Clean and validate records** | Fix the spreadsheet: dates as `2026-03-31` or `31/03/2026`, enum values as listed below, one row per record, region and home codes that exist, people by email. Save as **CSV (comma separated)**. | Client data owner | A CSV per record type |
| 5 | **Import into staging** | Upload in the *development* environment: Start an import → choose the record type → enter the expected total → upload → match columns → Save and check. Then Send for approval, a second person approves, then Import now. Follow the loading order below. | Migration lead + approver | Every batch in development shows *Imported* |
| 6 | **Generate migration exception reports** | On each batch, "Download problems (CSV)" lists every row that was left out with the reason. The same list is on screen under "Rows with problems". | Migration lead | An exception report per batch, sent to the client |
| 7 | **Obtain client validation** | The client opens the staging site and checks a sample against their own records: counts per home, five named people, three open actions, one incident, one risk, one complaint, a policy. Corrected rows come back as a **new CSV** and are imported as a new batch. | Client data owner | Written confirmation that staging matches |
| 8 | **Import approved data into production** | Repeat steps 5–6 in production with the files the client validated. Same order, same expected totals, a different approver from the uploader. | Migration lead + approver | Every production batch shows *Imported* |
| 9 | **Reconcile totals** | Open each batch: the reconciliation card shows records in the file, the client's expected total, imported, and left out. Sign-off is **blocked** unless imported + left out = rows in the file and the expected total (if given) equals the rows in the file. Then compare with the client's own counts in the app (care homes, people per home, open actions, risks). | Approver | Every batch reconciles with no issues |
| 10 | **Record migration sign-off** | On each batch, enter a sign-off note (what was checked, who agreed) and press *Sign off*. Complete the sign-off sheet below and keep it with the project records. | Approver (not the uploader) + client | Every batch shows *Signed off*; the sheet is signed |

## Loading order

Later record types point at earlier ones, so load in this order. A row that points at something missing is left out with a
message such as "Care home XYZ does not exist. Import care homes first."

1. Regions
2. Care homes (needs regions)
3. People (needs regions and homes; departments must already exist if you use the department column)
4. Compliance register (needs homes and people)
5. Audit templates (independent)
6. Corrective actions, risks, incidents, complaints, documents (need homes and people)
7. Training records (need people; courses are created from the course code and name the first time they appear)

After people are loaded, **check the roles**: nobody can be imported as an organisation administrator, so give those roles
by hand in Administration → People.

## What can go wrong, and what it means

| You see | Why | What to do |
|---|---|---|
| "This record already exists, so it would be a duplicate." | The same code, email, title or date is already in the system (a region or home code, an email address, a requirement title, and so on). | Remove it from the file, or correct the code. Do not delete the existing record to make room. |
| "This row repeats row N in the file." | Two rows in the file have the same key. | Remove one. |
| "… does not exist. Import care homes first." | Reference to a home, region or person that is not there yet. | Load the earlier record type first, or correct the code or email. |
| "Administrators cannot be imported." | The role is Organisation Administrator. | Import as another role and promote in People. |
| "Some records changed since approval, so the file was checked again and needs approving once more." | Someone created a clashing record between approval and import. | Approve the re-checked batch again. |
| "The import failed and nothing was saved." | A technical error rolled the whole batch back. | Check the activity log, try again, ask support if it repeats. |
| "The client expected N records but the file has M." | The file is not the file the client counted. | Find the missing or extra rows with the client before signing off. |

## CSV layouts

Save every file as CSV (comma separated). The first row is the heading row. Headings may be the names below or the field names;
any other heading can be paired by hand on the *Match the columns* step. Cells containing commas go in double quotes. Dates are
`YYYY-MM-DD` or `DD/MM/YYYY` (times as `2026-03-31 14:30`). Several values in one cell are separated with `;`. A file can hold up to
5,000 records and 5 MB; split larger files. Yes/no columns accept `yes`, `no`, `y`, `n`, `true`, `false`, `1`, `0`.
Choice columns are not case sensitive and treat spaces as underscores (`in progress` means `IN_PROGRESS`).

**Audit templates** use one row per question. Rows with the same *Template code* form one template (the template name and pass
mark must match on every row). Sections appear in the order they first appear in the file. Choices are written `Label:score`
separated by `|`, with a score from 0 to 100. Templates arrive as **drafts** unless *Template status* is `PUBLISHED`; review
and publish them before scheduling audits.

**Training** creates a course the first time a course code appears (it needs the course name then). The expiry date is worked
out from the number of months a course is valid for when it is left blank.

**Documents** import the details and the file *name* only. Attach each file afterwards from the document page, then publish.

The tables below are generated from the importer's own definitions. "Needed" means the importer will not accept the row without it.

### 1. Regions

The regional structure homes belong to.

Import after: nothing (can go first).

| Column | Needed | Notes |
|---|---|---|
| Region name | Yes | The name people will see. Example: `South East` |
| Region code | Yes | A short unique code of 2 to 12 letters, numbers or hyphens. Example: `SE` |
| Description | No | Optional notes. Example: `Kent, Surrey and Sussex` |

### 2. Care homes

Home profiles. Import regions first.

Import after: REGIONS.

| Column | Needed | Notes |
|---|---|---|
| Home name | Yes | The name people will see. Example: `Oakfield House` |
| Home code | Yes | A short unique code. Example: `OAK` |
| Region code | No | The code of an existing region. Example: `SE` |
| Address | No | Street address. Example: `1 Oak Lane, Maidstone` |
| Postcode | No |   Example: `ME14 1AA` |
| Phone | No |   Example: `01622 000000` |
| Email | No |   Example: `oakfield@example.org` |
| Home type | No | For example Residential, Nursing, Dementia care. Example: `Residential` |
| Service type | No | For example Older people. Example: `Older people` |
| Registered beds | No | Whole number. Example: `40` |
| Operational beds | No | Whole number. Example: `38` |
| Current occupancy | No | Whole number. Example: `35` |
| Location registration number | No |   Example: `1-123456789` |
| Registered provider | No |   Example: `Zion Care Ltd` |
| Registration status | No | PENDING, REGISTERED, SUSPENDED, DEREGISTERED. Defaults to PENDING. Example: `REGISTERED` |
| Registration date | No | YYYY-MM-DD or DD/MM/YYYY. Example: `2019-04-01` |
| Opening date | No | YYYY-MM-DD or DD/MM/YYYY. Example: `2015-09-14` |
| Operating status | No | PRE_OPENING, OPEN, TEMPORARILY_CLOSED, CLOSED. Defaults to OPEN. Example: `OPEN` |
| Home manager email | No | An existing user. Example: `manager@example.org` |

### 3. People

Staff accounts and their role. People are invited later; no passwords are imported and no emails are sent.

Import after: REGIONS, CARE_HOMES.

| Column | Needed | Notes |
|---|---|---|
| Email | Yes | Used to sign in. Must be unique. Example: `ade.bello@example.org` |
| First name | Yes |   Example: `Ade` |
| Last name | Yes |   Example: `Bello` |
| Job title | No |   Example: `Care Assistant` |
| Employee ID | No |   Example: `E1042` |
| Phone | No |   Example: `07700 900000` |
| Department | No | The name of an existing department. Example: `Nursing` |
| Manager email | No | An existing user. Example: `manager@example.org` |
| Employment status | No | ACTIVE, ON_LEAVE, SUSPENDED, LEFT. Defaults to ACTIVE. Example: `ACTIVE` |
| Role | Yes | The role key or name, for example staff_member or Care Home Manager. Example: `staff_member` |
| Access scope | Yes | ORGANISATION, REGION, CARE_HOME. Example: `CARE_HOME` |
| Region or home code | No | Required when the scope is REGION or CARE_HOME. Example: `OAK` |

### 4. Compliance register

Requirements and how each home currently stands. One row per requirement.

Import after: CARE_HOMES, USERS.

| Column | Needed | Notes |
|---|---|---|
| Requirement title | Yes | What must be met. Example: `Fire risk assessment reviewed` |
| Category | Yes | Created if it does not exist. Example: `Health and safety` |
| Standard reference | No | For example a regulation number. Example: `Reg 12` |
| Description | No |   Example: `Annual review by a competent person.` |
| Source | No | CQC, LEGISLATION, INTERNAL_POLICY, CONTRACTUAL, OTHER. Defaults to INTERNAL_POLICY. Example: `CQC` |
| Applies to | No | ORGANISATION, REGION, CARE_HOME, DEPARTMENT. Defaults to CARE_HOME. Example: `CARE_HOME` |
| Review frequency | No | DAILY, WEEKLY, MONTHLY, QUARTERLY, ANNUALLY, AD_HOC. Defaults to MONTHLY. Example: `ANNUALLY` |
| Effective date | Yes | YYYY-MM-DD or DD/MM/YYYY. Example: `2026-01-01` |
| Evidence required | No | What proves it. Example: `Signed assessment` |
| Risk level | No | LOW, MEDIUM, HIGH, CRITICAL. Defaults to MEDIUM. Example: `HIGH` |
| Owner email | No | An existing user. Example: `kemi.brown@example.org` |
| Care home codes | No | Codes separated by semicolons. Blank means every care home. Example: `OAK;WIL` |
| Current status | No | NOT_ASSESSED, COMPLIANT, PARTIALLY_COMPLIANT, NON_COMPLIANT, NOT_APPLICABLE, EXPIRED. Defaults to NOT_ASSESSED. Example: `COMPLIANT` |
| Last reviewed | No | Date of the last review. Example: `2026-02-10` |
| Next review | No | Date the next review is due. Example: `2027-02-10` |

### 5. Audit templates

Templates in a flat layout: one row per question, rows sharing a template code make one template. Imported as drafts unless you say otherwise.

Import after: nothing (can go first).

| Column | Needed | Notes |
|---|---|---|
| Template code | Yes | Groups the rows of one template. Example: `IPC-MONTHLY` |
| Template name | Yes | Repeat on every row of the template. Example: `Monthly infection control audit` |
| Template category | No |   Example: `Infection control` |
| Template description | No |   Example: `Walk-round checklist.` |
| Pass mark | No | Percent from 1 to 100. Defaults to 80. Example: `85` |
| Template status | No | DRAFT or PUBLISHED. Defaults to DRAFT so it can be checked first. Example: `DRAFT` |
| Section | Yes | Sections appear in the order they first show in the file. Example: `Hand hygiene` |
| Question | Yes |   Example: `Is hand gel available at every entrance?` |
| Answer type | Yes | YES_NO, COMPLIANT_NON_COMPLIANT, PASS_FAIL, YES_NO_NA, SINGLE_CHOICE, MULTIPLE_CHOICE, NUMBER, TEXT, DATE, FILE, RATING_SCALE, SIGNATURE. Example: `YES_NO` |
| Weight | No | Whole number from 1 to 10. Defaults to 1. Example: `2` |
| Critical question | No | yes or no. A failed critical question fails the audit. Example: `no` |
| Answer required | No | yes or no. Defaults to yes. Example: `yes` |
| Evidence required | No | yes or no. Example: `no` |
| Guidance | No | Help shown to the auditor. Example: `Check each entrance.` |
| Choices | No | For choice questions: Label:score separated by \| (score 0 to 100). Example: `Yes:100\|Partly:50\|No:0` |

### 6. Corrective actions

Outstanding corrective actions. No tasks or notifications are created.

Import after: CARE_HOMES, USERS.

| Column | Needed | Notes |
|---|---|---|
| Action title | Yes |   Example: `Replace the frayed hoist sling` |
| Care home code | Yes | An existing care home. Example: `OAK` |
| Description | No |   Example: `Found during the March audit.` |
| Priority | No | LOW, MEDIUM, HIGH, CRITICAL. Defaults to MEDIUM. Example: `HIGH` |
| Status | No | OPEN, ASSIGNED, IN_PROGRESS, SUBMITTED, VERIFIED, CLOSED, REJECTED, CANCELLED, REOPENED. Defaults to OPEN. Example: `IN_PROGRESS` |
| Owner email | No | An existing user. Needed once work has been assigned. Example: `ade.bello@example.org` |
| Manager email | No | An existing user. Example: `david.okafor@example.org` |
| Due date | Yes | YYYY-MM-DD or DD/MM/YYYY. Example: `2026-06-30` |
| Raised on | No | Defaults to the day of import. Example: `2026-03-12` |
| Progress percent | No | 0 to 100. Example: `40` |
| Action plan | No |   Example: `Order new slings and retire the old ones.` |
| Original reference | No | The reference in the old system. Example: `OLD-0042` |

### 7. Risk register

Existing risks, scored with your current scoring model.

Import after: CARE_HOMES, USERS.

| Column | Needed | Notes |
|---|---|---|
| Risk title | Yes |   Example: `Falls on the first-floor corridor` |
| Care home code | Yes |   Example: `OAK` |
| Category | Yes | One of: Clinical care, Medication, Safeguarding, Health and safety, Fire safety, Infection control, Staffing, Environment and equipment, Regulatory and compliance, Financial, Reputational, Information governance, Other. Example: `Health and safety` |
| Description | Yes |   Example: `The flooring changes level by the east lounge.` |
| Risk owner email | Yes | An existing user. Example: `david.okafor@example.org` |
| Date identified | Yes | YYYY-MM-DD or DD/MM/YYYY. Example: `2026-01-15` |
| Likelihood | Yes | A whole number on your scale (1 to 5 by default). Example: `4` |
| Impact | Yes | A whole number on your scale (1 to 5 by default). Example: `4` |
| Existing controls | No |   Example: `Handrails fitted.` |
| Control effectiveness | No | NONE, WEAK, PARTIAL, STRONG. Defaults to NONE. Example: `PARTIAL` |
| Mitigation plan | No |   Example: `Level the threshold.` |
| Action owner email | No | An existing user. Example: `ade.bello@example.org` |
| Next review date | Yes |   Example: `2026-09-01` |
| Status | No | OPEN, MITIGATING, ACCEPTED, CLOSED. Defaults to OPEN. Example: `MITIGATING` |

### 8. Incidents

Historical incident records. Status is kept as given; no escalations, tasks or notifications are created. Safeguarding cases cannot be imported.

Import after: CARE_HOMES, USERS.

| Column | Needed | Notes |
|---|---|---|
| Title | Yes | A short summary. Example: `Resident found on the floor beside bed` |
| Care home code | Yes |   Example: `OAK` |
| Category | Yes | Created if it does not exist. Example: `Falls` |
| Type | No | INCIDENT, NEAR_MISS, ACCIDENT, HAZARD. Defaults to INCIDENT. Example: `ACCIDENT` |
| Date and time of incident | Yes | YYYY-MM-DD HH:MM or DD/MM/YYYY HH:MM. Example: `2026-02-03 07:45` |
| Date and time reported | No | Defaults to the incident time. Example: `2026-02-03 08:10` |
| Location in the home | No |   Example: `Room 14` |
| Description | Yes |   Example: `Found sitting on the floor. No visible injury.` |
| Severity | No | LOW, MEDIUM, HIGH, CRITICAL. Defaults to MEDIUM. Example: `HIGH` |
| Status | No | REPORTED, TRIAGE, INVESTIGATION, REVIEW, ACTION_MANAGEMENT, CLOSED. Defaults to CLOSED for historical records. Example: `CLOSED` |
| Reporter email | No | An existing user. Defaults to the person importing. Example: `priya.nair@example.org` |
| Investigator email | No | An existing user. Example: `david.okafor@example.org` |
| Investigation findings | No |   Example: `Call bell was out of reach.` |
| Root cause | No |   Example: `Equipment placement.` |
| Lessons learned | No |   Example: `Check call bell position at every round.` |
| Closed on | No | Needed when the status is CLOSED; defaults to the import day. Example: `2026-02-20` |
| Closure comments | No |   Example: `Actions complete.` |

### 9. Complaints

Outstanding complaints and relevant history. No reminders or notifications are created.

Import after: CARE_HOMES, USERS.

| Column | Needed | Notes |
|---|---|---|
| Care home code | Yes |   Example: `OAK` |
| Category | Yes | One of: Care and treatment, Staff attitude or conduct, Communication, Food and nutrition, Cleanliness and environment, Medication, Personal belongings, Fees and billing, Safety, Activities and social life, Other. Example: `Communication` |
| Date received | Yes | YYYY-MM-DD or DD/MM/YYYY. Example: `2026-04-02` |
| Complainant name | Yes |   Example: `Margaret Ellis` |
| Complainant email | No |   Example: `margaret@example.org` |
| Complainant phone | No |   Example: `07700 900001` |
| Relationship to resident | No |   Example: `Daughter` |
| Resident name | No |   Example: `Joan Ellis` |
| Description | Yes |   Example: `We were not told about the room move.` |
| Desired outcome | No |   Example: `An apology and a named contact.` |
| Status | No | RECEIVED, ACKNOWLEDGED, ASSIGNED, INVESTIGATION, RESPONSE, RESOLVED, CLOSED. Defaults to RECEIVED. Example: `INVESTIGATION` |
| Handler email | No | An existing user. Needed from ASSIGNED onwards. Example: `david.okafor@example.org` |
| Acknowledged on | No | Needed from ACKNOWLEDGED onwards. Example: `2026-04-03` |
| Investigation details | No |   Example: `Spoke to the night team.` |
| Resolution | No | Needed for RESOLVED and CLOSED. Example: `Apology given and a keyworker named.` |
| Outcome | No | UPHELD, PARTIALLY_UPHELD, NOT_UPHELD, WITHDRAWN. Needed for RESOLVED and CLOSED. Example: `UPHELD` |
| Closed on | No | Defaults to the import day when CLOSED. Example: `2026-04-20` |
| Satisfaction (1 to 5) | No |   Example: `4` |

### 10. Policies and documents

Document details only. Files are attached afterwards from the document page. No staff acknowledgements are requested.

Import after: CARE_HOMES, USERS.

| Column | Needed | Notes |
|---|---|---|
| Title | Yes |   Example: `Medication policy` |
| Type | No | POLICY, PROCEDURE, CERTIFICATE, FORM, GUIDANCE, OTHER. Defaults to POLICY. Example: `POLICY` |
| Category | Yes | Created if it does not exist. Example: `Medicines` |
| Description | No |   Example: `How medicines are ordered, stored and given.` |
| Care home code | No | Leave blank for the whole organisation. Example: `` |
| Owner email | No | An existing user. Defaults to the person importing. Example: `kemi.brown@example.org` |
| Confidentiality | No | GENERAL, RESTRICTED, CONFIDENTIAL. Defaults to GENERAL. Example: `GENERAL` |
| Version | No | Defaults to 1.0. Example: `2.1` |
| Status | No | DRAFT, APPROVED, PUBLISHED, REVIEW_DUE, SUPERSEDED, ARCHIVED. Defaults to PUBLISHED. Example: `PUBLISHED` |
| Effective date | No | Needed for PUBLISHED. Example: `2026-01-01` |
| Review date | No |   Example: `2027-01-01` |
| Expiry date | No | For certificates. Example: `` |
| File name | No | The file to attach later. Example: `medication-policy-v2-1.pdf` |
| Needs staff acknowledgement | No | yes or no. Recorded for later; nobody is asked now. Example: `yes` |

### 11. Training records

Completed training. A course is created from the code and name the first time it is seen.

Import after: USERS.

| Column | Needed | Notes |
|---|---|---|
| Person email | Yes | An existing user. Example: `ade.bello@example.org` |
| Course code | Yes |   Example: `MOVING-HANDLING` |
| Course name | No | Needed when the course does not exist yet. Example: `Moving and handling` |
| Valid for (months) | No | Used when the course is created and when no expiry date is given. Example: `12` |
| Completed on | Yes | YYYY-MM-DD or DD/MM/YYYY. Example: `2026-03-05` |
| Expires on | No | Worked out from the course when blank. Example: `2027-03-05` |
| Score | No | 0 to 100. Example: `92` |
| Certificate reference | No |   Example: `CERT-88121` |


## Sign-off sheet

Copy this table for each environment (staging, production).

| Record type | Source file | File received (date, from) | Expected total | In file | Imported | Left out (reason in exception report) | Batch id | Uploaded by | Approved by | Signed off by / date |
|---|---|---|---|---|---|---|---|---|---|---|
| Regions | | | | | | | | | | |
| Care homes | | | | | | | | | | |
| People | | | | | | | | | | |
| Compliance register | | | | | | | | | | |
| Audit templates | | | | | | | | | | |
| Corrective actions | | | | | | | | | | |
| Risks | | | | | | | | | | |
| Incidents | | | | | | | | | | |
| Complaints | | | | | | | | | | |
| Documents | | | | | | | | | | |
| Training records | | | | | | | | | | |

**Client statement:** "I confirm that the records above agree with the information Zion Care supplied, that the records left
out are listed in the exception reports we received, and that we accept the migrated data."

| | Name | Role | Date | Signature |
|---|---|---|---|---|
| Client | | | | |
| GrowthPlug migration lead | | | | |
| Approver | | | | |
