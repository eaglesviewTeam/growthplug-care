import type { ProductGuide } from '@growthplug-care/shared-types';

/** For the people who set the organisation up: homes, people, roles and rules. */
export const ADMINISTRATOR_GUIDE: ProductGuide = {
  key: 'administrator',
  name: 'Administrators',
  audience: 'For the organisation\'s administrators, who set up care homes, people and what each role may do.',
  groups: [
    {
      title: 'Setting up',
      sections: [
        {
          id: 'organisation',
          title: 'Organisation, regions and care homes',
          summary: 'Describe your group and each home in it.',
          blocks: [
            { type: 'paragraph', text: 'Open **Settings**. **Organisation** holds your group\'s details. Under it, **Care homes**, **Regions** and **Departments** let you shape the structure.' },
            { type: 'steps', items: ['Choose **Care homes**, then the new home button.', 'Enter its name, type of home and service type.', 'Save. You can now invite people to it.'] },
          ],
        },
        {
          id: 'people',
          title: 'Invite people',
          summary: 'Add a person and decide where they work.',
          blocks: [
            { type: 'steps', items: ['Open **Settings**, then **People**, and choose the new person button.', 'Enter their name and email, choose their role, and choose where it applies: one care home, a region or the whole organisation.', 'Save. They receive an invitation to set a password.'] },
            { type: 'paragraph', text: 'If the email does not arrive, open the person and choose **Resend invitation**.' },
          ],
        },
        {
          id: 'roles',
          title: 'Roles and permissions',
          summary: 'Decide what each role can see and do.',
          blocks: [
            { type: 'paragraph', text: 'Open **Settings**, then **Roles & permissions**. Each role is a set of permissions. A page appears in someone\'s sidebar only when their role allows it.' },
            { type: 'callout', kind: 'tip', text: 'Give people the least they need. Add a permission when someone asks and it is justified, rather than starting wide.' },
          ],
        },
      ],
    },
    {
      title: 'Rules and records',
      sections: [
        {
          id: 'categories',
          title: 'Compliance categories and escalation',
          summary: 'Group requirements, and decide who hears when something is late.',
          blocks: [
            { type: 'paragraph', text: '**Compliance categories** group your requirements. **Escalation rules** decide who is told, and when, if something is overdue.' },
          ],
        },
        {
          id: 'import',
          title: 'Data import',
          summary: 'Bring existing records in from a spreadsheet.',
          blocks: [
            { type: 'steps', items: ['Open **Settings**, then **Data import**.', 'Choose what you are importing and download the template.', 'Fill the template in, upload it and review what will be added before you confirm.'] },
          ],
        },
        {
          id: 'activity-log',
          title: 'Activity log',
          summary: 'See who did what, and when.',
          blocks: [{ type: 'paragraph', text: 'Open **Settings**, then **Activity log**. Every important change is recorded with who made it and when, which is what an inspector or an investigation will ask for.' }],
        },
        {
          id: 'ai-settings',
          title: 'How AI is used',
          summary: 'What it does, what it never does, and how it is switched on.',
          blocks: [
            { type: 'list', items: ['AI only **suggests**. A person reads, edits and saves everything.', 'Prompts never include resident or staff names.', 'The care-note rewriter is **off** until your organisation asks for it to be switched on, because it handles health information.', 'If the AI service is not available, every feature works without it and the AI buttons are hidden.'] },
          ],
        },
      ],
    },
  ],
};
