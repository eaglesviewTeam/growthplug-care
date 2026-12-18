import type { ProductGuide } from '@growthplug-care/shared-types';

/** For registered managers and compliance leads: keeping evidence, actions and inspections in order. */
export const MANAGER_GUIDE: ProductGuide = {
  key: 'manager',
  name: 'Managers',
  audience: 'For registered managers, deputies and compliance leads who run a home or a group and answer to an inspector.',
  groups: [
    {
      title: 'Compliance',
      sections: [
        {
          id: 'compliance-overview',
          title: 'Compliance overview and register',
          summary: 'See what is met, what is not, and what is overdue.',
          blocks: [
            { type: 'paragraph', text: 'Open **Compliance**, then **Overview** for the headline position. **Compliance register** lists every requirement with its owner, status and next review date.' },
            { type: 'paragraph', text: 'Open a requirement to see its evidence, comments and history. Anything that needs approval appears under **Action Center**, then **Approvals**.' },
          ],
        },
        {
          id: 'evidence',
          title: 'Evidence management',
          summary: 'Keep the proof an inspector will ask for.',
          blocks: [
            { type: 'steps', items: ['Open **Documentation**, then **Evidence management**.', 'Choose a piece of evidence to open it on its own page.', 'Attach or replace the file, and link it to the requirements it supports.'] },
          ],
        },
        {
          id: 'audits',
          title: 'Audits',
          summary: 'Run internal audits from a template and record external ones.',
          blocks: [
            { type: 'steps', items: ['Open **Audits** and choose **Templates** to pick or build the checklist.', 'Start an **Internal audit** from the template and answer each question.', 'Findings that need fixing become actions.'] },
          ],
        },
        {
          id: 'inspections',
          title: 'External inspections and reports',
          summary: 'Set up an inspection, record its outcome and turn its findings into actions.',
          blocks: [
            { type: 'steps', items: ['Open **Audits**, then **External audits**, and use **Set up an external inspection**.', 'When the report arrives, open the outcome. It opens as a full page, not a pop-up.', 'Attach the report. Where AI is on, **Read the report** lists the actions it suggests; you tick the ones to create.'] },
            { type: 'callout', kind: 'note', text: 'The suggestions come from reading the report. They are a starting point: you decide which become actions.' },
          ],
        },
      ],
    },
    {
      title: 'Putting things right',
      sections: [
        {
          id: 'actions',
          title: 'Actions and their plan',
          summary: 'Raise an action, tick off each step, and submit it for checking.',
          blocks: [
            { type: 'steps', items: ['Open **Action Center** and choose **Raise action**.', 'Describe the action, the root cause and the plan. The **✨ Draft … with AI** button can suggest wording.', 'Work through the **action plan** and tick each step as it is done.', 'Choose **Submit**. Someone with permission then verifies it.'] },
            { type: 'callout', kind: 'warning', text: 'You cannot submit an action until every step of its plan is ticked. This is so the progress shown is always true.' },
          ],
        },
        {
          id: 'feedback',
          title: 'Complaints, incidents and safeguarding',
          summary: 'Respond within the time you set, and learn from every one.',
          blocks: [
            { type: 'paragraph', text: 'Open **Compliance**, then **Feedback**. Each complaint moves through steps; on the respond step the **✨ Draft … with AI** button can suggest a reply you then edit.' },
            { type: 'paragraph', text: 'Compliments sit alongside complaints so you can show both to an inspector.' },
          ],
        },
        {
          id: 'lessons',
          title: 'Lessons learned and themes',
          summary: 'Record what was learned, and find what keeps coming up.',
          blocks: [
            { type: 'steps', items: ['Open **Documentation**, then **Lessons learned**.', 'Record what happened, what was learned and what will change.', 'Choose **Find themes with AI** to group lessons that share a cause.'] },
            { type: 'callout', kind: 'note', text: 'A theme is shown only when at least two real lessons support it, and each one links back to those lessons.' },
          ],
        },
        {
          id: 'drills',
          title: 'Emergency drills',
          summary: 'Plan drills, record who took part, and see who missed the last one.',
          blocks: [
            { type: 'steps', items: ['Open **Operations**, then **Continuity**, and add a drill with its **steps to follow**.', 'When it has been held, choose **Record** and mark who took part. Everyone starts as taking part; switch off anyone who was absent.', 'Use **Who took part** on the drill to see its history.'] },
            { type: 'paragraph', text: 'The **Missed the last drill** tab lists staff who were absent so you can run a catch-up.' },
          ],
        },
      ],
    },
    {
      title: 'Policies and learning',
      sections: [
        {
          id: 'publish-policy',
          title: 'Publish a policy and check it was read',
          summary: 'Send a policy to the right people and see who has acknowledged it.',
          blocks: [
            { type: 'steps', items: ['Open **Documentation**, then **Policies and documents**, and choose the new document button.', 'Choose who must read it. Tick **Must be read to the end** if people should not be able to confirm before scrolling through it.', 'Publish. The people chosen see it under **Policies for me to read**.'] },
            { type: 'paragraph', text: 'A quiz is written from the policy\'s own text, so the questions stay true to it. People earn a badge for passing.' },
          ],
        },
        {
          id: 'insight',
          title: 'Reports and insights',
          summary: 'Numbers you can show a board or an inspector.',
          blocks: [{ type: 'paragraph', text: 'Open **Insight**. **Reports** are the standard reports, **Management reports** are written summaries, and **Insights** points out what is changing.' }],
        },
      ],
    },
  ],
};
