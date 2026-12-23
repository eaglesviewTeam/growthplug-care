# To do

Open items after the 19.12.2026 meeting-feedback work (branch `feature/compliance-meeting-feedback-two`).

- [ ] **Get a CQC API key.**
  - **Use case:** a manager opens External audits, picks a care home, and sees that home's CQC report timeline from the official CQC register. They don't need to leave the app or look the home up on the CQC site. The home's CQC location ID is set when the home is created, and the timeline reads it from there. Without the key the card shows "not connected".
  - **How to use it once the key is set:**
    1. Go to Administration, Care homes, and open the home (or add a new one).
    2. Fill in **CQC location ID** (it looks like `1-115730648`) and save.
    3. Pick that home in the care home selector at the top, then open Audits, External audits.
    4. The **CQC timeline** card at the top lists the home's reports from CQC. A link on each opens the home's reports page on the CQC site.
  - Sign up at https://api-portal.service.cqc.org.uk/, subscribe to the Syndication API and copy the primary key.
  - Set `CQC_API_SUBSCRIPTION_KEY` in Render (API service) and in your local `.env`.
  - Open a care home that has a CQC location ID (for example `1-115730648`) and check that the timeline under External audits fills in.
  - If it shows "unavailable", set `CQC_API_BASE_URL`. The default is `https://api.service.cqc.org.uk/public/v1`; the older address is `https://api.cqc.org.uk/public/v1`.

- [ ] **Run the migration** `20261223090000_meeting_feedback_two` on staging.
  - **Use case:** the new features store their data in tables this migration creates. Until it runs, these fail on staging: quiz settings, quiz timer and history, care home links and CQC Inspection Buddy notes, What's new and Support pages. It also adds the two starting support links (the CQC regulations page and the gov.uk AI in social care page).

- [ ] **Look over the new screens in a browser**, at phone, tablet and desktop widths.
  - **Use case:** care staff use these screens on phones. Check each flow end to end:
    - Care home page: add a home on the full page, with home links and a CQC Inspection Buddy, then log a correspondence note.
    - Quiz: an admin sets the number of questions, the pass mark and the prompt, then resets to the default. A staff member takes the quiz, sees the timer and the report on sections to revisit, then opens quiz history.
    - Platform pages: What's new, with the unread badge in the top bar, and Support.
    - Global search: a person finds only records they are allowed to open.
    - "Draft with AI": the bar appears inside a writing box when it is in focus, and a draft is written and can be edited. Check that it doesn't cover text in very short boxes.
