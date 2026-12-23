# To do

Open items after the 19.12.2026 meeting-feedback work (branch `feature/compliance-meeting-feedback-two`).

- [ ] **Get a CQC API key.** Sign up at https://api-portal.service.cqc.org.uk/, subscribe to the Syndication API and copy the primary key.
  - Set `CQC_API_SUBSCRIPTION_KEY` in Render (API service) and in your local `.env`.
  - Open a care home that has a CQC location ID (for example `1-115730648`) and check that the timeline under External audits fills in.
  - If it shows "unavailable", set `CQC_API_BASE_URL`. The default is `https://api.service.cqc.org.uk/public/v1`; the older address is `https://api.cqc.org.uk/public/v1`.
- [ ] **Run the migration** `20261223090000_meeting_feedback_two` on staging. It also adds the two starting support links.
- [ ] **Look over the new screens in a browser**, at phone, tablet and desktop widths: care home page, quiz screens, What's new, Support, global search, and the "Draft with AI" bar that appears when a writing box is in focus.
