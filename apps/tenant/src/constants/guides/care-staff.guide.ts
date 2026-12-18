import type { ProductGuide } from '@growthplug-care/shared-types';

/** For everyone who works in a care home: the daily jobs, not the management side. */
export const CARE_STAFF_GUIDE: ProductGuide = {
  key: 'care-staff',
  name: 'Care staff',
  audience: 'For carers, seniors and anyone who uses GrowthPlug Care during a shift. You only see the pages your role allows, so some pages named here may not appear for you.',
  groups: [
    {
      title: 'Getting started',
      sections: [
        {
          id: 'sign-in',
          title: 'Sign in and find your way around',
          summary: 'Where things are, and how to move between care homes.',
          blocks: [
            { type: 'paragraph', text: 'Sign in with your work email and password. The **sidebar** on the left lists the main areas: Home, Compliance, People, Operations and Insight. Choosing one opens its pages as tabs across the top.' },
            { type: 'steps', items: ['Open the **menu button** at the top left on a phone to see the sidebar.', 'If you work in more than one home, choose the home from the home picker at the top of the page. Everything you see then belongs to that home.', 'Use **Dashboard** for your overview and **Notifications** for anything waiting for you.'] },
            { type: 'callout', kind: 'tip', text: 'You only see the pages your role is allowed to use. If you need a page you cannot see, ask your manager to change your role.' },
          ],
        },
        {
          id: 'notifications',
          title: 'Notifications',
          summary: 'Messages about tasks, reviews, policies and feedback.',
          blocks: [
            { type: 'paragraph', text: 'Open **Notifications** from the Home section. New items are marked until you open them. Choose an item to go straight to the record it is about.' },
            { type: 'paragraph', text: 'Feedback of every kind (compliments, complaints and similar) is gathered under one **Feedback** category, so you can choose how loudly to hear about it in **Notification settings** on your profile.' },
          ],
        },
        {
          id: 'profile',
          title: 'Your profile and badges',
          summary: 'Your details, your notification choices and the badges you have earned.',
          blocks: [
            { type: 'paragraph', text: 'Open your profile from the account menu at the top right. It shows your details and the **policy badges** you have earned by passing a policy quiz.' },
            { type: 'table', headings: ['Badge', 'What it means'], rows: [['Bronze', 'You passed the quiz.'], ['Silver', 'You scored 90% or more.'], ['Gold', 'You scored 100%.']] },
          ],
        },
      ],
    },
    {
      title: 'During your shift',
      sections: [
        {
          id: 'daily-record',
          title: 'Log activities and daily notes',
          summary: 'Record what you did with a resident, and write the daily note.',
          blocks: [
            { type: 'steps', items: ['Open **People**, then **Daily record**, and choose the resident.', 'Choose **Log activity**, pick what you did and how the resident responded.', 'Add a short note about what happened and save.'] },
            { type: 'callout', kind: 'note', text: 'Where your organisation has switched it on, the **✨ Draft … with AI** button helps you word the daily note. It only suggests; read it, change it and save it yourself. It never sees resident or staff names.' },
            { type: 'paragraph', text: 'On a resident\'s recent activity, **Summarise with AI** turns the activity titles, outcomes and notes into a short summary you can read at a glance.' },
          ],
        },
        {
          id: 'handover',
          title: 'Handover',
          summary: 'Pass on what the next shift needs to know.',
          blocks: [
            { type: 'steps', items: ['Open **People**, then **Handover**.', 'Write what happened, what is still open and anything the next shift must watch for.', 'Save. The next shift sees it when they open Handover.'] },
            { type: 'callout', kind: 'tip', text: 'Use the **✨ Draft … with AI** button to turn rough points into a clear note, then check every fact before you save.' },
          ],
        },
        {
          id: 'residents',
          title: 'Residents and care plans',
          summary: 'Find a resident, read their care plan and record assessments.',
          blocks: [
            { type: 'paragraph', text: 'Open **People**, then **Residents**. Search by name or filter by home. Choose a resident to see their profile, care plan, contacts and records.' },
            { type: 'paragraph', text: 'For a resident who has not moved in yet, the **Before admission** card lists what is still to do. Each row opens the exact form, and when you save you come straight back to the checklist.' },
          ],
        },
        {
          id: 'incidents',
          title: 'Report an incident, complaint or safeguarding concern',
          summary: 'Raise it as soon as it happens so the right person is told.',
          blocks: [
            { type: 'steps', items: ['Open **Compliance**, then **Feedback**, and choose **Incidents**, **Complaints** or **Safeguarding**.', 'Choose the **New** button and fill in what happened, when and where.', 'Save. The right people are notified straight away.'] },
            { type: 'callout', kind: 'warning', text: 'If someone is in immediate danger, call for help first and record it afterwards.' },
          ],
        },
        {
          id: 'tasks',
          title: 'My tasks',
          summary: 'Everything assigned to you, in one list.',
          blocks: [
            { type: 'paragraph', text: 'Open **Action Center**, then **Tasks**. Tick a task when it is done. Tasks that are overdue are marked so you can start with those.' },
          ],
        },
      ],
    },
    {
      title: 'Learning and policies',
      sections: [
        {
          id: 'policies',
          title: 'Read and acknowledge a policy',
          summary: 'Open the policy, read to the end, then confirm you understood it.',
          blocks: [
            { type: 'steps', items: ['Open **Documentation**, then **Policies and documents**, and look under **Policies for me to read**.', 'Open the policy and scroll to the end. When the policy must be read to the end, the confirm button stays off until you have.', 'Take the short quiz if there is one. You may retake it if you do not pass.', 'Choose **I have read and understood**.'] },
            { type: 'callout', kind: 'note', text: 'Your answer and the time you read it are kept as your record. Passing the quiz earns a badge on your profile.' },
          ],
        },
        {
          id: 'training',
          title: 'My training',
          summary: 'What you have done, and what is due.',
          blocks: [{ type: 'paragraph', text: 'Open **People**, then **My training**. It shows your courses, their dates and anything that has expired or is about to.' }],
        },
        {
          id: 'assistant',
          title: 'Ask the assistant',
          summary: 'Find a policy or understand your position in plain language.',
          blocks: [
            { type: 'paragraph', text: 'Open **Insight**, then **Assistant**. Type a question such as "Which policy covers medication errors?" or choose one of the suggestions. Answers link to the records they came from, so you can check them.' },
            { type: 'callout', kind: 'warning', text: 'The assistant can be wrong. Treat it as a quick way to find the right page, and check the source before you act. It answers one question at a time, and there is a daily limit.' },
          ],
        },
      ],
    },
  ],
};
