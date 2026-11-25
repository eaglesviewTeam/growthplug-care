# Trial period plan

The agreed one-month client trial after go-live (spec 6.5). The aim is simple: find out what does not work for real people doing
real work, fix what is broken quickly, and write down everything else so nothing is lost.

## Who is responsible

| Job | Named person | Backup |
|---|---|---|
| Trial lead (runs the weekly review, owns the log) | | |
| Technical owner (deploys fixes, watches the system) | | |
| Client champion (collects feedback from the homes) | | |
| Data owner (answers dashboard and data questions) | | |

## How people report a problem or an idea

One log, kept in a shared spreadsheet or the project tracker, with these columns. Anyone can add to it; the trial lead tidies it daily.

| Column | What goes in it |
|---|---|
| ID | Running number, `T-001` |
| Date and who reported it | |
| Type | **Bug** (something does not work), **Data** (a number or record looks wrong), **Usability** (it works but is awkward or confusing), **Request** (a new need) |
| Where | The screen address or the menu path, for example `Audits & inspections → Detail`, `/incidents/detail` |
| What they did, what they expected, what happened | Three short sentences. A screenshot helps. Never paste resident or safeguarding details into the log. |
| Home and role | Which home, and which role the person was using |
| Severity | See below |
| Owner / status / fixed in release | |

**Severity**

| Severity | Meaning | Response | Fix |
|---|---|---|---|
| **Critical** | Nobody can work, data is lost or wrong, someone can see what they should not (especially safeguarding, complaints, other homes), or a deadline alert is missed | Acknowledge within 1 hour in working hours | Same day, or a workaround the same day |
| **High** | A main process is blocked for some people, no workaround | Within 1 working day | Within 3 working days |
| **Medium** | A workaround exists, or it affects a few people | Within 2 working days | Next planned release |
| **Low** | Cosmetic, wording, suggestions | Logged and thanked | Prioritised at the weekly review |

A suspected leak of confidential information (safeguarding, complaints, people's records) is **always critical**. Stop using the
affected screen, tell the technical owner by phone, and do not describe the detail in writing.

## What the team watches each week

### System health (technical owner, daily)

- The health check is up and response times are normal (`GET /api/v1/health`).
- Error rate and server errors on the API (alerts in section 8 of `docs/DEPLOYMENT_CHECKLIST.md`).
- All six scheduled jobs ran and returned success: compliance, complaint, risk, document, workforce and escalation sweeps.
- Email is being delivered; check the SMTP provider for bounces.
- File uploads and downloads work; storage and database size and cost against the alert thresholds.
- Backups ran, and the latest one is restorable (test once in the first week).
- Slow screens: note which screen, which home, how many records.

### Adoption (client champion, weekly)

Take these numbers from the system. Most come from the Overview, Reports and the Activity log (Administration → Activity log).

| Measure | Target for the trial |
|---|---|
| People who have accepted their invitation and signed in | 90% of invited people by the end of week 1 |
| People who signed in at least once a week | 80% of home managers and every compliance and regional manager, every week |
| Compliance reviews submitted and approved on time | Overdue reviews falling week on week |
| Audits completed against scheduled | 100% of audits due in the month |
| Incidents reported and triaged within the standard | Every incident triaged inside the triage time; critical incidents escalated the same day |
| Complaints acknowledged and answered inside the deadlines | 100% (3 days to acknowledge, 28 days to respond) |
| Policy acknowledgements completed | Rising towards 100% before each due date |
| Training in date | Moving up; expiring items have an action |
| Notifications read, tasks completed | Tasks not left overdue |
| Support calls per week | Falling week on week |

### Dashboard accuracy (data owner, weeks 1 and 3)

Check at least ten figures against a count you can do another way, in each of two homes:

- Compliance score (compliant ÷ applicable; not-applicable is excluded; not-assessed counts against the score).
- Overdue reviews, overdue audits, open and overdue corrective actions.
- Open incidents, critical risks, outstanding complaints.
- Policy acknowledgement completion and training compliance percentages.
- The group overview (comparison between homes and regions) against the home overviews.

Record each check: what the dashboard said, what the manual count said, who checked. Any difference is a **Data** item, severity
high until explained.

### Safeguarding and confidentiality (trial lead, weekly)

- Only named safeguarding leads can open safeguarding (spot check with a non-lead account).
- The safeguarding access history for each case looks right to the lead.
- Confidential reporters stay hidden from people who cannot assign leads.
- Notifications still contain no names or case detail.

## Weekly rhythm

| When | What |
|---|---|
| Daily | Technical owner checks health and jobs; trial lead tidies the log and answers criticals |
| Weekly (30 minutes) | Trial review: new items, severity check, what ships this week, adoption numbers, one decision for the client |
| End of week 2 | Mid-trial check with the client sponsor: is anything stopping a home from using the system? |
| End of trial | Review meeting and the closing report |

## Releases during the trial

- Fixes go to `develop` and are tested on the development site before they reach production.
- Before every production release the release gates in section 9 of `docs/DEPLOYMENT_CHECKLIST.md` are run, including the end-to-end suite.
- Database changes are written as new migrations; nothing already released is edited. Tell the client about every release in one line.
- Critical fixes may skip the weekly rhythm but not the release gates.

## Closing report (end of the trial)

One document to the client containing:

1. Adoption numbers against the targets above, home by home.
2. Every defect: found, fixed, still open, with severity and dates.
3. Dashboard accuracy checks and their results.
4. System health: uptime, incidents, slowest screens, cost.
5. The requests and usability list, grouped, with a recommendation (do now, plan, decline) and a rough size.
6. Anything the client asked to be added (the Phase 7 modules such as residents, maintenance and catering are separate from trial fixes).
7. A recommendation: continue to full service, extend the trial, or stop, with reasons.
8. The client sign-off:

| | Name | Role | Decision | Date |
|---|---|---|---|---|
| Client sponsor | | | Continue / extend / stop | |
| GrowthPlug trial lead | | | | |
