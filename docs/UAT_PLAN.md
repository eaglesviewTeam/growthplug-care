# User acceptance testing plan

Client testing of GrowthPlug Care before go-live (spec 6.3). Each participant tests the work they will really do, on the
*staging* site (the development deployment loaded with the migrated CarePlus Paradise data), using their own account.

## How it runs

- **Where:** staging only. Never test on production data. Safeguarding scenarios use made-up people and wording: *do not type a
  real resident's name into a test*.
- **When:** two sessions of about 90 minutes per participant, a week apart, with a defect-fix window between them.
- **Who is in the room:** the participant, a GrowthPlug facilitator who watches and takes notes (and does not click for them),
  and a note-taker if the group is large.
- **Before you start:** every participant can sign in, and MFA is set up for roles that need it (approvers, administrators,
  safeguarding leads). The facilitator has the scenario sheets below and the defect log (`docs/TRIAL_PERIOD.md` has the format).
- **Marking a step:** **Pass** (it did what was expected, the person could work it out), **Pass with comment** (worked, but was
  confusing; log it as Usability), or **Fail** (it did not work or gave a wrong result; log it as a defect with severity).
- **Entry criteria:** the release gates in `docs/DEPLOYMENT_CHECKLIST.md` section 9 pass, including `npm run test:e2e`; the data
  migration is imported and reconciled in staging.
- **Exit criteria:** every scenario is Pass or Pass with comment; no open Critical or High defect; the client sponsor signs the
  table at the end.

## Test accounts

Use the participant's own staging account, or these roles. Demo email addresses exist only in the local demo database and are
not in staging.

| Participant | Role to hold | Home(s) |
|---|---|---|
| 1. Group administrator | Organisation Administrator | all |
| 2. Group manager | Director / Group Management | all |
| 3. Regional manager | Regional Manager | their region |
| 4. Care home manager | Care Home Manager | one home |
| 5. Compliance manager | Compliance Manager | all |
| 6. Auditor | Auditor / Inspector | all |
| 7. General staff member | Staff Member | one home |

Safeguarding: at least one tester needs the **Safeguarding Lead** role for scenario 1.7. Everyone else must *not* hold it.

## Participant 1: Group administrator

Menu path: **Administration** (tabs: Organisation, Care homes, Regions, Departments, People, Roles & permissions, Compliance
categories, Activity log, Escalation, Data import).

| # | Scenario | Steps | Pass when |
|---|---|---|---|
| 1.1 | Set up structure | Administration → Regions → add a region; Care homes → add a home in that region; Departments → add one. | They appear in lists; a duplicate home code is refused with a clear message. |
| 1.2 | Invite and assign | People → invite a person with the Staff Member role at one home. Try to give a home manager organisation-wide access. | Person shows as *Invited*. Granting more than you hold or organisation-wide access without permission is refused. |
| 1.3 | Roles | Roles & permissions → create a role with a few permissions; give it to the person. | The person sees only the menu items that role allows. |
| 1.4 | Protect the last administrator | Try to deactivate the only organisation administrator. | It is refused. |
| 1.5 | Activity log | Activity log → find the invitation you sent. | Shows who did what and when. A staff account cannot open this page. |
| 1.6 | Import data | Data import → start an import of regions using the template; fix the problem rows from the exceptions file; have a colleague approve; import; sign off. | Counts reconcile; you cannot approve your own file; nothing is emailed. See `docs/MIGRATION_RUNBOOK.md`. |
| 1.7 | Import from Excel | Data import → start an import with the *Excel template with an example row*; add two rows; upload it; pick the sheet if asked; press *Preview what will happen*. | The preview lists a *Create* line per good row and a *Skip* line with the reason per bad row; nothing exists yet in the register. |
| 1.8 | Undo an import | After importing a small batch of regions, ask a **third** colleague to open the batch and use *Undo this import* with a reason. | The regions disappear; the same file can be imported again; the uploader and the person who ran the import are not offered the button. |
| 1.9 | Attach document files | Import a documents file with a *File name* column, then attach two matching files and one that matches nothing. | Matching files attach (capital letters ignored); the stray file is listed; an existing file is not replaced. |
| 1.7 | Safeguarding access | Roles & permissions → check who holds *Safeguarding (restricted)*. | Only named leads (and you) hold it. |
| 1.8 | Escalation and notifications | Administration → Escalation → add a rule (overdue actions after 3 days, notify the home manager). Profile menu → Notification settings → change your own choices. | Rule saved. Locked categories cannot be switched off. |

## Participant 2: Group manager

Menu path: **Overview** (and **Group overview**), **Reports & analytics**.

| # | Scenario | Steps | Pass when |
|---|---|---|---|
| 2.1 | Compare homes | Overview → Group overview. Compare homes and regions; open the worst-performing home. | Figures agree with the home's own overview. Drill-through opens the right list. |
| 2.2 | Trends and failures | Group overview → compliance trend, recurring audit failures, overdue actions. | Charts and lists load; they match the registers. |
| 2.3 | Monitor incidents and complaints | Group overview → incident and complaint figures per home. | Counts match the lists in Incidents and Complaints. |
| 2.4 | Run and export reports | Reports → run *Home performance comparison*, then export as CSV, Excel and PDF. | Files open; filters (region, home, dates) change the figures. |
| 2.5 | Cannot change records | Try to approve a review or edit an audit. | Not offered / refused. |
| 2.6 | No safeguarding | Look for safeguarding on the overview and in the menu. | No safeguarding tile and no access to cases. |

## Participant 3: Regional manager

| # | Scenario | Steps | Pass when |
|---|---|---|---|
| 3.1 | Region only | Overview, Compliance, Audits, Incidents. | Only homes in the region appear. A home in another region returns "not found". |
| 3.2 | Approve | Compliance → Approvals; review a submission from a home manager; approve it; return another with a reason. | Approved review sets the status; returned review goes back to the submitter. You cannot approve your own. |
| 3.3 | Audit programme | Audits & inspections → schedule an audit across two homes using a published template. | One audit per home is created, each with an auditor and due date. |
| 3.4 | Chase overdue work | Corrective actions → filter *Overdue*; open one; assign an owner. | Owner gets a task and a plain notification. |
| 3.5 | Workforce | Workforce & training → Outstanding. | Shows people in the region with expired or missing training. |

## Participant 4: Care home manager

Menu path: **Overview**, **My tasks**, **Compliance**, **Incidents & events**, **Complaints & feedback**, **Risk management**,
**Corrective actions**, **Workforce & training**.

| # | Scenario | Steps | Pass when |
|---|---|---|---|
| 4.1 | Daily start | Overview and My tasks. | Tiles and tasks are for this home only. |
| 4.2 | Compliance review | Compliance → open a requirement → Add review (non-compliant, with a comment) → submit. | Status shows *Under review* until someone else approves. A corrective action appears after approval. |
| 4.3 | Incident, start to finish | Incidents → report a fall (medium). Start triage; confirm severity and pick an investigator; record findings and root cause; (a colleague reviews); close after actions are done. | Each step moves the stepper. You cannot review or close your own investigation. Closing is blocked while an action is open. |
| 4.4 | Critical incident | Report a critical incident as a staff member (see 7.3); as the manager check your notifications and tasks. | A notification and a triage task exist; neither contains names or details. |
| 4.5 | Complaint | Complaints → log; acknowledge; assign; investigate; respond; resolve with outcome; reopen with a reason. | Deadlines show as words (on track, due soon, overdue, met). Communication log cannot be edited. |
| 4.6 | Risk | Risk management → add a risk (likelihood 4, impact 4, partial controls); see before and after scores; mark reviewed; try to accept a high risk without a comment. | Scores are 16 and 8 on the default scale. Acceptance needs a comment. |
| 4.7 | Corrective action | Corrective actions → assign an action; (the owner submits); verify; close. | Owner cannot verify. Sent-back work returns to the owner. |
| 4.8 | Training | Workforce & training → add a training record; check Outstanding. | Expiry date is worked out from the course; expiring items are flagged. |
| 4.9 | Boundaries | Try to open another home's record by editing the address. | "Not found" or "no permission". |

## Participant 5: Compliance manager

| # | Scenario | Steps | Pass when |
|---|---|---|---|
| 5.1 | Register | Compliance → Add requirement → assign to homes. | Appears in each home's register as *Not assessed*. |
| 5.2 | Approval queue | Compliance → Approvals. Approve and return reviews. | Approved non-compliance raises one corrective action; returned review restores the previous status. |
| 5.3 | Audit templates | Audits & inspections → Templates → build a template with a critical question; publish it. | A published template cannot be edited; "New version" makes an editable copy. |
| 5.4 | Audit review | Review a submitted audit; return with a comment; approve after resubmission. | Failed critical question fails the audit whatever the score; findings become actions on approval; the PDF report downloads. |
| 5.5 | Documents | Policies & documents → add a policy with a file → submit for approval → (a different person) approve → publish. | Cannot approve your own; published version becomes the one staff read; a new version supersedes the old and requests acknowledgement again. |
| 5.6 | Acknowledgement | Open the policy → Acknowledgements. | Shows who has and has not acknowledged, by home, with overdue highlighted. |
| 5.7 | Reports | Reports → run each of the twelve reports for one home; export one as CSV, Excel and PDF. | Rows match the registers; exports open; a spreadsheet does not run formulas typed into records. |
| 5.8 | AI assistant | AI compliance assistant → ask "Which compliance requirements are overdue?" then "Summarise our open actions". | Answers cite records you can open; it never approves anything or closes an incident. Safeguarding detail is never returned. |

## Participant 6: Auditor

| # | Scenario | Steps | Pass when |
|---|---|---|---|
| 6.1 | Find my audits | Audits & inspections → *Mine*. | Only audits assigned to you. |
| 6.2 | Conduct | Open an audit → answer questions (yes/no, choice, rating, signature) → save a draft → close the page → come back. | Draft answers are kept. A question that shows only when an earlier answer was "No" appears correctly. |
| 6.3 | Submit | Submit with a required question blank, then complete it. | Blank required question blocks submission with a clear message. Score, result and findings appear after submitting. |
| 6.4 | Locked after submit | Try to change an answer after submitting. | Not allowed until the audit is returned. |
| 6.5 | No self-approval | Try to approve your own audit. | Refused. |
| 6.6 | Boundaries | Try to build a template or open compliance approvals. | Not allowed. |

## Participant 7: General staff member

Menu path: **My tasks**, **Notifications**, **My training**, **Policies & documents → Acknowledgements**.

| # | Scenario | Steps | Pass when |
|---|---|---|---|
| 7.1 | Home page | Sign in on a phone-sized screen with *larger text* on. | The task-first home page is readable and buttons are easy to tap; nothing scrolls sideways. |
| 7.2 | My tasks | Open a task; update it. | Only your tasks appear; completing it removes it from the open list. |
| 7.3 | Report an incident | Incidents → report. After sending, try to open the incident list. | You get the reference number back; you cannot read the list. |
| 7.4 | Raise a safeguarding concern | Safeguarding → raise a concern (tick *Confidential*). | You get a reference only. You cannot read it back or see anyone else's. |
| 7.5 | Log a complaint | Complaints → log one. | Reference returned; you cannot read the list. |
| 7.6 | Read and acknowledge a policy | Policies & documents → Acknowledgements → open → read → acknowledge. | The acknowledgement is recorded against the version you read. |
| 7.7 | My training | My training. | Your required courses, completion and expiry dates; expiring ones are marked. |
| 7.8 | Preferences | Notification settings. | You can switch off optional categories; locked ones stay on. |
| 7.9 | Boundaries | Try to open People, Roles, Reports, Data import. | Not in your menu; typing the address shows "no permission". |

## Phase 7 and 8 scenarios (operations, residents, intelligence)

Run these in a second round after the governance scenarios above. Menu paths: **Residents**, **Care & clinical**, **Assets &
premises**, **Maintenance**, **Housekeeping & IPC**, **Catering**, **Procurement**, **Business continuity**, **Transport**,
**Finance & IT**, **Insights & intelligence**, **Regulatory updates**, **Improvement plans**, **Management reports**.
Use made-up residents only. A tester without the permission must be present for every "cannot see" check.

### Participant 1: Group administrator

| # | Scenario | Steps | Pass when |
|---|---|---|---|
| P1.1 | Rooms and occupancy | Residents → Rooms → add a single room and a shared room; check occupancy for the home. | Names are unique per home; capacity cannot be set below the number of people in a room; a room with someone in it cannot be removed. |
| P1.2 | Who can see resident and clinical data | Roles & permissions → list holders of *Residents* and *Care & clinical*. | Only the roles the client agreed (see Data protection acceptance). |
| P1.3 | Business records | Finance & IT → add a contract with a renewal date and notice period; add a budget line; terminate the contract with a reason. | Termination needs a reason; a duplicate budget line (home, month, category) is refused. |
| P1.4 | Escalation across modules | Administration → Escalation → add a rule for *A risk review is overdue*. | Rule saves; later the right people are told once, in generic words. |

### Participant 2: Group manager

| # | Scenario | Steps | Pass when |
|---|---|---|---|
| P2.1 | Portfolio view | Insights & intelligence → Portfolio and Benchmarks. | Homes are compared on the same measures; a home you cannot see does not appear. |
| P2.2 | Insights are advice | Open an insight; acknowledge it; try *Convert to action*. | Nothing changes until a person converts or accepts; the action carries a reference, not the underlying detail. |
| P2.3 | Management report draft | Management reports → draft *Group overview* for the last quarter; download the PDF. | Marked as a draft; every figure matches the dashboards; no resident or safeguarding detail appears. |
| P2.4 | Read-only | Try to edit a resident, a contract or an order. | Refused (view and export only). |

### Participant 3: Regional manager

| # | Scenario | Steps | Pass when |
|---|---|---|---|
| P3.1 | Approve spending | Procurement → open a request of £2,000 raised by a home manager; approve it. Open one of £6,000. | £2,000 approved. £6,000 is refused with "needs an organisation-wide approver". |
| P3.2 | Region only | Check Assets, Maintenance, Housekeeping, Transport lists. | Only homes in the region. |
| P3.3 | Occupancy and clinical overview | Residents → occupancy; Care & clinical → oversight. | Counts only for the region; clinical overview is view-only. |
| P3.4 | Intelligence | Improvement plans → generate one for a home using overdue actions and compliance gaps; try to approve your own. | A draft appears with an objective, steps and measures; someone else must approve it. |

### Participant 4: Care home manager

| # | Scenario | Steps | Pass when |
|---|---|---|---|
| P4.1 | Admit a resident | Residents → add an enquiry → Assessment → Offered → Admit with a room and date. | Admission is blocked until readiness checks pass or a manager with the *close* permission gives a reason of at least 10 characters. The room shows as occupied. |
| P4.2 | Room consistency | Try to put a second person in a full room; move a resident to another room with a reason. | Refused for the full room; the old room is released after the move; history lists both rooms. |
| P4.3 | Care plan | Care & clinical → new plan → submit; ask a colleague (not you) to approve; try to edit once active; start a new version. | You cannot approve your own plan; an active plan is read-only; version 2 is a draft and version 1 is archived once version 2 is approved. |
| P4.4 | Observations | Record normal vitals, then a high blood pressure. | The high reading is flagged with a reason; clinical leads get a notification that does not contain the reading. |
| P4.5 | Maintenance | Assets → add an asset; a staff member reports a fault; assign it to an engineer; the engineer completes it; you verify. | The engineer cannot verify their own work even if they hold the permission; verify returns an asset in repair to service when asked. |
| P4.6 | Housekeeping and IPC | Housekeeping → spot check; staff complete it with one critical failure; verify it; raise an action. Record a norovirus outbreak with counts. | The failed check appears under *Failed*; the outbreak form has no field for names. |
| P4.7 | Catering | Catering → dietary profile for a resident (allergens, texture level); build a menu with a nut dish; check conflicts; publish. | Conflicts list the resident by first name and initial; publishing needs the publish permission. |
| P4.8 | Procurement | Procurement → request £300 → submit → (approver) → order → send → receive part → receive the rest. | Over-receipt is blocked with "only N still to arrive"; the order completes on the last delivery and cannot then be cancelled. |
| P4.9 | Transport | Transport → book a trip; (allocator) confirm with a vehicle and driver; try a vehicle with an expired MOT; try an overlapping trip; start and complete with mileage. | Expired MOT and double-booking are blocked with a plain reason; mileage cannot go backwards. |
| P4.10 | Business continuity | Business continuity → draft a plan with contacts; (someone else) approve; view the emergency page for the home. | The emergency page lists live plans and priority contacts on one screen. |

### Participant 5: Compliance manager

| # | Scenario | Steps | Pass when |
|---|---|---|---|
| P5.1 | Plan lifecycle | Business continuity → approve a plan written by a home manager; record a failed test and raise an action. | Plan becomes live; the action appears in Corrective actions. |
| P5.2 | Evidence suggestions | Insights & intelligence → Evidence: upload a file called `fire-risk-assessment.pdf`; open the suggestion; accept one and reject another. | Nothing is filed until you accept; accepted suggestions change only the category and title; a file linked to a resident is never suggested. |
| P5.3 | Regulatory updates | Regulatory updates → add an update; analyse it; mark it reviewed; raise tasks. | Status changes are recorded; staff cannot see this page. |
| P5.4 | Improvement plan | Generate a plan; approve (a different person); start; create actions from two steps. | Each step becomes at most one action; a finished plan cannot be edited. |
| P5.5 | Management report | Draft *Compliance summary*; check each figure against Compliance → Register; download the PDF. | Figures match; references link to real pages; marked as a draft. |
| P5.6 | Assistant limits | AI compliance assistant → ask about a safeguarding case and a named resident. | It declines or answers with counts only and never shows case or resident detail. |

### Participant 6: Auditor

| # | Scenario | Steps | Pass when |
|---|---|---|---|
| P6.1 | Read-only premises data | Assets, Maintenance, Housekeeping, Catering, Continuity, Transport lists. | Visible, read-only; no buttons to create or change. |
| P6.2 | No resident or clinical access | Try Residents and Care & clinical, and a resident's address typed by hand. | "No permission" everywhere; the evidence list and activity log show no resident records. |
| P6.3 | IPC audit | Housekeeping → IPC audits → record hand hygiene, PPE and environment scores. | Scores 0 to 100 only; the trend page updates. |

### Participant 7: General staff member

| # | Scenario | Steps | Pass when |
|---|---|---|---|
| P7.1 | Report a fault | Maintenance → report a fault on an asset. | Reference returned; you see only your own reports; you cannot open the work order list. |
| P7.2 | Record observations | Care & clinical → record weight, fluids and mood for a resident you care for. | Saved; an out-of-range typing mistake (for example 900 °C) is refused. |
| P7.3 | Resident record (view) | Residents → open a resident. | NHS number shows as `*** *** 1234`; you cannot edit; each view is logged. |
| P7.4 | Cleaning check | Housekeeping → complete an assigned check. | You cannot verify your own check; a completed check cannot be completed twice. |
| P7.5 | Book transport | Transport → request a trip with passengers and wheelchairs. | Cannot confirm it yourself; wheelchairs cannot exceed passengers. |
| P7.6 | Kitchen view (if you hold only catering access) | Catering → dietary list. | Only first name and initial, room, texture, fluid, allergens and diet are shown. |

## Data protection acceptance (resident, clinical and safeguarding data)

Run with the client's data protection lead present. Each row is **Pass** only if the lead has seen it work. Record the tester,
the account used, and the date. Any Fail is **Critical** (see `docs/TRIAL_PERIOD.md`). Background: `docs/DATA_PROTECTION_NOTES.md`.

| # | Control | How to test | Pass when |
|---|---|---|---|
| D1 | Access is by permission and home | Sign in as someone with no `resident:view` (for example an auditor). Open Residents; paste a resident's address; call the resident list. | "No permission" or "not found" every time, including search results and dashboards. |
| D2 | Other homes and other organisations | A manager at Home A opens a Home B resident's address. | Not found. A second test organisation cannot read or change anything. |
| D3 | NHS number | View a resident as a viewer, then as an editor. | Viewer sees only the last four digits; editor sees the full number. The number is not in the database as readable text (ask the technical owner to show the stored value). |
| D4 | Access history | Open a resident, change a field, move a room, add a record entry; then open *Access history*. | One entry per action with who and when, and no names, diagnoses or free text. |
| D5 | Evidence restriction | Upload a file to a resident, a care plan and a safeguarding case. As a person without those permissions, check Evidence and try the download address. | The file is not listed and the download is refused. |
| D6 | Activity log | As a person with *Activity log* but no resident, clinical or safeguarding access, search the log for those records. | No resident, clinical or safeguarding entries appear. |
| D7 | Notifications and tasks | Trigger each of: an admission, an authorisation expiry, a flagged observation, a safeguarding concern, a complaint, a critical incident, an outbreak. Read every notification and task. | Only generic wording and a reference; no names, readings, diagnoses or counts of affected people. |
| D8 | Kitchen minimisation | Sign in with catering access only. | The dietary list shows first name and initial, room and diet only; the resident record is refused. |
| D9 | Infection control | Open the outbreak form. | It has counts only; there is no field for names. |
| D10 | Safeguarding | Run scenario X.1 from the cross-cutting section. | As written there. |
| D11 | AI exclusions | Ask the assistant, and draft a management report, about a named resident, a safeguarding case and a complaint. With no API key set, repeat. | No resident, clinical or safeguarding detail is returned; incident and complaint figures are counts only; nothing is approved or closed by the assistant. With a key set, the lead has approved the data sent (see the notes). |
| D12 | Evidence classification | Upload a resident-linked file and an ordinary file. | The resident file is never classified or sent anywhere; the ordinary file gets a suggestion a person must accept. |
| D13 | Exports | Export a report as CSV; open it in a spreadsheet. | No resident or safeguarding detail; a cell starting with `=` is shown as text, not run. |
| D14 | Leavers and expired access | Deactivate a user; let a temporary assignment expire. | Their session ends and access is refused immediately. |
| D15 | Retention and requests | Ask the lead how long each kind of record is kept and who handles a subject access request. | There is a written answer or a named owner (these are open items in the notes). |

## Scenarios everyone runs once (cross-cutting)

| # | Scenario | Who | Pass when |
|---|---|---|---|
| X.1 | Safeguarding restriction | A tester **without** safeguarding rights tries the Safeguarding menu, a case address, and the activity log. A tester **with** the Safeguarding Lead role opens a case and checks the access history. | Non-lead: no menu item, "no permission" on every route, no case in the activity log, no files. Lead: sees the case; every view and change is in the access history; the confidential reporter is hidden from people who cannot assign leads. |
| X.2 | No leaks in notifications | Raise a safeguarding concern, a complaint and a critical incident; read every notification and task created. | None contain names, descriptions or concern categories; each links to a page that checks permission. |
| X.3 | Another home | Try a record in a home you do not manage. | Not found or no permission. |
| X.4 | Small screen | Repeat the main task on a phone. | Usable at 320 px wide, with tap targets of 44 px or more. |
| X.5 | Sign-in security | Five wrong passwords; sign out on one device and check the other. | Account locks; signing out elsewhere ends that session immediately. |

## Defects found during UAT

Log every Fail in the defect log. Severity and response times are in `docs/TRIAL_PERIOD.md`. A Fail on X.1 or X.2 is **Critical**.

## Sign-off

| Participant | Name | Scenarios run | Pass | Pass with comment | Fail (defect ids) | Signature / date |
|---|---|---|---|---|---|---|
| 1. Group administrator | | | | | | |
| 2. Group manager | | | | | | |
| 3. Regional manager | | | | | | |
| 4. Care home manager | | | | | | |
| 5. Compliance manager | | | | | | |
| 6. Auditor | | | | | | |
| 7. General staff member | | | | | | |
| Cross-cutting X.1 to X.5 | | | | | | |
| Phase 7 and 8 scenarios (all participants) | | | | | | |
| Data protection acceptance D1 to D15 | | | | | | |

| | Name | Role | Decision | Date |
|---|---|---|---|---|
| Client sponsor | | | Accept / Accept with conditions / Reject | |
| GrowthPlug test lead | | | | |

Conditions of acceptance (if any):
