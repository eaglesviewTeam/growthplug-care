# User acceptance testing plan

Client testing of GrowthPlug Care before go-live (spec 6.3). Each participant tests the work they will really do, on the
*staging* site (the development deployment loaded with the migrated Zion Care data), using their own account.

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

| | Name | Role | Decision | Date |
|---|---|---|---|---|
| Client sponsor | | | Accept / Accept with conditions / Reject | |
| GrowthPlug test lead | | | | |

Conditions of acceptance (if any):
