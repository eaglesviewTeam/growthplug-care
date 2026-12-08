# Data migration runbook: CarePlus Paradise

How CarePlus Paradise's existing information is moved into GrowthPlug Care (spec 6.1). Everything happens on the **Data import**
screen (Administration → Data import, `/administration/imports`). No one edits the production database by hand.

This document is written so the client and the operations team can run the migration themselves. If you only read one part,
read **"What the client and operations team must do themselves"** below.

## How it works in one minute

1. You fill in a template (Excel or CSV) for one kind of record, for example care homes.
2. You upload it. The system matches your columns, checks every row, and tells you exactly what is wrong with each bad row.
3. You can **preview** what the import would do. Nothing is saved by a preview.
4. A **second person** approves it, and someone who is not the uploader runs the import.
5. The system reconciles the totals (rows in the file = rows imported + rows left out) and a second person signs it off.
6. If it turns out to be wrong, **undo it within 7 days** (see "Undoing an import").

Rules the system enforces for you:

- **Two people for every load.** The person who uploads a file cannot approve it or sign it off.
- **All or nothing.** Each batch is written in one go. If anything fails, nothing from that batch is saved.
- **Nothing is sent.** Importing never sends an email, creates a task, raises an escalation or asks anyone to acknowledge a policy.
  People are loaded as *invited*, with no password.
- **Only new records.** An import adds records. It never changes or replaces anything that already exists; a row that
  matches an existing record is left out and reported.
- **Safeguarding and resident clinical records are never imported.** There is no template for them. They are entered inside
  the system by the right people.
- Imported records are marked as created by "Data import", and each has an audit-log entry with the batch id.

## What the client and operations team must do themselves

The software cannot do these. Allow time for them; they are most of the work.

| # | Task | Who | Why it matters |
|---|---|---|---|
| 1 | **Collect the data.** Get every file from the client by a secure route, never by email attachment. List each file, its date and who sent it. | Migration lead | You need to know exactly what was received. |
| 2 | **Decide the scope.** Agree what history comes across: for example incidents from the last 24 months, complaints still open or closed in the last year, only open actions. Anything outside the scope is left out on purpose. | Client and migration lead | An import cannot tell what you meant to leave behind. |
| 3 | **Clean the spreadsheets.** Follow "Preparing the source data" below: one row per record, codes that exist, dates that are real dates, an email for every person. | Client data owner | Most rejected rows come from unclean data. |
| 4 | **Write down the expected totals.** For each file, the client states how many records they believe they sent, and you enter it when you upload. | Client data owner | It is the only way to notice records that went missing before the file reached you. |
| 5 | **Rehearse in the development environment** with the real files (or a copy with names scrambled). Fix the problems before touching production. | Migration lead | Production loads should be a repeat of a load that already worked. |
| 6 | **Validate with the client.** The client checks a sample against their own records (counts per home, five named people, three open actions, an incident, a risk, a complaint, a policy). | Client data owner | The system can only check the file, not whether the file is right. |
| 7 | **Send corrected rows as a new file.** Rows that were left out are fixed in the spreadsheet and imported as a new batch. A batch is never edited after the fact. | Client data owner | Keeps the record of what was loaded and when. |
| 8 | **Attach the document files.** Documents import as details only. Upload the files afterwards in the **Attach files** step (see below), and check none are left waiting. | Operations | A document without its file is a gap in the library. |
| 9 | **Run the load in production** in the same order with the validated files. A different person approves and runs it. | Migration lead and approver | Same order, same files, same totals. |
| 10 | **Reconcile and sign off.** Compare the screen's totals with the client's own counts, then sign off each batch. Complete the sign-off sheet at the end of this document and keep it with the project records. | Approver and client | Your evidence that the migration was checked. |
| 11 | **Set people up after import.** Nobody can be imported as an organisation administrator. Give those roles by hand, check roles and scopes, then **send the invitations** from Administration → People. Importing sends none. | Organisation administrator | People cannot sign in until you invite them. |
| 12 | **Keep out what must not be imported.** Do not put safeguarding cases or resident clinical records in any file. | Everyone | Those are entered by authorised staff inside the system. |
| 13 | **Keep the source files and exception reports** in the restricted project folder for as long as your records policy says. | Migration lead | You may need to show what was loaded and what was left out. |

## Who does what

| Role | Who | Does |
|---|---|---|
| Migration lead | GrowthPlug delivery | Owns the plan, uploads files, fixes mappings, produces the exception reports |
| Client data owner | CarePlus Paradise (named in the plan) | Supplies and cleans the files, states the expected totals, validates in staging |
| Approver | A second GrowthPlug or CarePlus Paradise person with `dataImport:approve` | Approves each batch, runs the import, signs off, may undo an import |
| Organisation administrator | CarePlus Paradise | Confirms the structure and the people at the end, sends invitations |

Only the organisation administrator role, and a role you create with the three `dataImport` permissions held
organisation-wide, can use the import screens. For a full load you need **three different people**: one to upload, one to approve,
and a third for anyone who must undo an import (the uploader and the person who ran the import cannot undo it).

## Preparing the source data

Do this in the client's spreadsheet before you upload anything.

1. **One sheet, one kind of record.** Do not mix homes and people on one sheet. Use the Excel template for that kind of record
   (Start an import → pick the record type → *Excel template*). Its second sheet, *Instructions*, explains every column.
2. **One row per record**, with the headings in row 1. Delete blank rows, totals rows, notes and merged header banners above the data.
3. **Keep the headings as they are.** If your own headings differ you can still pair them on the "Match the columns" step.
4. **Codes first.** Give every region and care home a short unique code (letters, numbers, hyphens; 2 to 12 characters). Every
   other sheet points at homes and regions by that code, and at people by email address. A code that is spelled two ways ("OAK" and
   "Oakfield") will be left out as "does not exist".
5. **People are identified by email.** Every person needs a unique email address. Use the same address wherever the person appears
   (owner, manager, reporter, handler, training).
6. **Dates must be real dates.** Type them as `2026-03-31` or `31/03/2026` (times as `2026-03-31 14:30`), or use Excel date cells.
   Do not use "March 2026", "Q2" or "TBC": empty is better than a guess.
7. **Phone numbers, postcodes and codes with leading zeros:** format those columns as **Text** in Excel before typing, or the
   leading zero is lost.
8. **Use the listed values for choice columns** (for example `HIGH`, `CLOSED`, `CARE_HOME`). Capitals, spaces and hyphens do not
   matter (`in progress` means `IN_PROGRESS`). The column reference at the end lists every allowed value.
9. **Several values in one cell** are separated with a semicolon: `OAK;WIL`.
10. **Remove duplicates yourself.** A row that repeats another row in the file, or matches a record already in the system, is left
    out. Decide which one is right before you upload.
11. **No formulas that matter.** Excel files are read by the values last saved; formulas are never calculated by the importer.
    Paste as values if in doubt.
12. **No passwords and no macros.** Password-protected workbooks and macro-enabled files (`.xlsm`) are refused. Save a copy as `.xlsx`.
13. **Size limits:** 5 MB and 5,000 records per file. Split larger files by home, region or year. An Excel file may have up to
    200 columns; if the workbook has several sheets you choose which one holds the records.
14. **Save a copy of the cleaned file** that you uploaded, unchanged, with the batch id once it exists.

## Excel or CSV

Both are accepted and give the same result.

- **Excel (.xlsx)** is easier for most people: it keeps real dates and has the Instructions sheet. Only the first sheet with records
  is read, unless the workbook has several sheets, in which case the upload panel lets you pick the right one before you upload.
  Older `.xls`, `.ods` and macro files are refused; save as `.xlsx`.
- **CSV (comma separated)** works too. Cells containing commas go in double quotes. Save as UTF-8 if your tool offers it, so names
  with accents survive.

## The steps

| # | Step | Where / how | Owner | Done when |
|---|---|---|---|---|
| 1 | **Receive client data** | Secure transfer only. Record file names, dates and who sent them on the sign-off sheet. | Migration lead | Every file listed, with the client's expected total |
| 2 | **Review source formats** | Open each file. Note columns, date formats, codes used for homes and regions, how people are identified, duplicates, free text that is really a list. | Migration lead | A one-page note per file |
| 3 | **Map source fields** | Download the template. Match the client's columns to the template's. | Migration lead + client data owner | Every required column has a source |
| 4 | **Clean and validate** | Follow "Preparing the source data". | Client data owner | One cleaned file per record type |
| 5 | **Import into staging** | Development environment: Start an import → record type → expected total → upload → match columns → *Save and check the file* → **Preview** → *Send for approval* → a second person *Approve* → someone else *Import now*. Follow the loading order below. | Migration lead + approver | Every batch in development shows *Imported* |
| 6 | **Exception reports** | On each batch, *Download problems (CSV)* lists every row that was left out and why. The same list is on screen under "Rows with problems". | Migration lead | Reports sent to the client |
| 7 | **Client validation** | The client checks the staging site against their records. Corrections come back as a **new file** and a new batch. | Client data owner | Written confirmation that staging matches |
| 8 | **Production load** | Repeat steps 5 and 6 in production with the validated files, same order, same expected totals, a different approver from the uploader. | Migration lead + approver | Every production batch shows *Imported* |
| 9 | **Reconcile totals** | The reconciliation card shows records in the file, the client's expected total, imported, and left out. Sign-off is **blocked** unless imported + left out = rows in the file and the expected total (if given) equals the rows in the file. Then compare with the client's counts in the app. | Approver | Every batch reconciles with no issues |
| 10 | **Sign off** | Enter a sign-off note (what was checked, who agreed) and press *Sign off*. Complete the sign-off sheet below. | Approver (not the uploader) + client | Every batch shows *Signed off* |

## Loading order

Later record types point at earlier ones, so load in this order. A row that points at something missing is left out with a
message such as "Care home XYZ does not exist. Import care homes first."

1. Regions
2. Care homes (needs regions)
3. People (needs regions and homes; a department used in the file must already exist)
4. Compliance register (needs homes and people)
5. Audit templates (independent)
6. Corrective actions, risks, incidents, complaints, documents (need homes and people)
7. Training records (need people; a course is created from its code and name the first time it appears)
8. Attach document files (after the documents batch is imported)

## Previewing before you commit

After the file has been checked, press **Preview what will happen**. For every row it says *Create* or *Skip* and, for creates, a
sentence about what would be made ("Create care home Oakfield House (OAK) in region SE"), plus anything created along the way
(a new compliance category, a new training course). **A preview saves nothing.** Preview as often as you like while you correct
the file. After a batch has been imported the preview is closed.

## Attaching document files

Documents import as details only (title, category, owner, dates, status and the **File name** column). To add the files:

1. Import the documents batch and make sure it shows *Imported*.
2. On the batch page, in **Attach the document files**, choose up to 50 files at a time. Repeat until none are waiting.
3. Each file goes to the document whose *File name* matches it. Capital letters and folder names are ignored, so
   `Policies/Medication-Policy.PDF` matches `medication-policy.pdf`.
4. The screen then lists files that matched no document, files that could not be used (wrong type, over 15 MB), and
   documents that already had a file. **An existing file is never replaced.**
5. Documents imported without a *File name* cannot be matched; add their files from the document page.
6. Allowed types: PDF, Word, Excel, text, images.

Files attached this way are only readable through the documents screens, which apply each document's confidentiality rules.

## Undoing an import

If a batch turns out to be wrong you can undo it for **7 days after it was imported**.

- **Who:** someone with the approve permission who is neither the person who uploaded the file nor the person who pressed *Import now*.
  They must give a reason (at least 10 characters).
- **What happens:** the records the batch created are removed (marked deleted and kept for the audit trail), their codes and
  email addresses are freed so a corrected file can be imported again, and the batch is marked *Undone*. People who were never
  invited are removed; training records have no recycle bin, so they are deleted outright.
- **What stays:** categories and training courses that the import created stay. Delete them in Settings if you do not want them.
- **When it is refused:** the screen lists every record in the way, with the reason. Typical reasons: the record has been edited
  since the import; a home now has residents, people, audits or other records attached; a person has been invited or has signed in;
  a policy has acknowledgements or a newer version; a risk, incident or complaint has files, tasks, actions or new notes.
  Fix or remove what is in the way, or leave the record and correct it by hand.
- **Order matters:** undo later batches first. Homes cannot be undone while people, compliance entries or other records still
  point at them, and regions cannot be undone while homes sit in them.
- After seven days an import can no longer be undone from the screen. Correct records by hand instead.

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
| "Choose a CSV or Excel (.xlsx) file to upload." | No file chosen, or a type we do not read. | Use `.csv` or `.xlsx`. |
| "Macro-enabled workbooks (.xlsm) are not accepted." | The file can contain macros. | Open it and Save As `.xlsx`. |
| "That is an older .xls file or a password-protected workbook." | Old format or password. | Save as `.xlsx` without a password. |
| "The workbook has no sheet called …" | The sheet name changed. | Pick the sheet again in the upload panel. |
| "The sheet has more than N rows / columns." | Too big. | Split into smaller files. |
| "This file unpacks to far more than its size." | The file is not an ordinary spreadsheet. | Save a clean copy from Excel. |
| "Every column in the file needs a heading." / "Two columns … same heading." | A blank or repeated heading in row 1. | Fix row 1. |
| "Care home code is required" / "… does not exist." | The code is spelled differently from the care homes import. | Use exactly the code from the homes file. |
| "Date … is not a date." | Text such as "TBC" or a month name. | Use a real date or leave it empty. |
| "This import cannot be rolled back because things have changed since it ran." | A record was edited or used. | Read the list on screen; remove the blocker or correct by hand. |
| "The 7 days allowed for rolling back this import have passed." | Too late to undo. | Correct records by hand. |

## Column reference

Headings may be the names below or the field names; any other heading can be paired by hand on the *Match the columns* step.
Cells containing commas go in double quotes in CSV. Yes/no columns accept `yes`, `no`, `y`, `n`, `true`, `false`, `1`, `0`.

**Audit templates** use one row per question. Rows with the same *Template code* form one template (the template name and pass
mark must match on every row). Sections appear in the order they first appear in the file. Choices are written `Label:score`
separated by `|`, with a score from 0 to 100. Templates arrive as **drafts** unless *Template status* is `PUBLISHED`; review and
publish them before scheduling audits.

**Training** creates a course the first time a course code appears (it needs the course name then). The expiry date is worked out
from the number of months a course is valid for when it is left blank.

**Documents** import the details and the file *name*; attach the files afterwards (see above).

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
| Registered provider | No |   Example: `CarePlus Paradise` |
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

**Client statement:** "I confirm that the records above agree with the information CarePlus Paradise supplied, that the records left
out are listed in the exception reports we received, and that we accept the migrated data."

| | Name | Role | Date | Signature |
|---|---|---|---|---|
| Client | | | | |
| GrowthPlug migration lead | | | | |
| Approver | | | | |
