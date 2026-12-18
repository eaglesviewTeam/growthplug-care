import type { ProductGuide } from '@growthplug-care/shared-types';

/** For GrowthPlug Care staff who run the platform: organisations, plans and people with platform access. */
export const PLATFORM_ADMIN_GUIDE: ProductGuide = {
  key: 'platform-admin',
  name: 'Platform admin',
  audience: 'For GrowthPlug Care staff who manage every organisation, package and platform user. Customer accounts are separate from platform accounts.',
  groups: [
    {
      title: 'Getting started',
      sections: [
        {
          id: 'sign-in',
          title: 'Sign in and tour the admin',
          summary: 'The five pages across the top, and what each one is for.',
          blocks: [
            { type: 'paragraph', text: 'Sign in with your platform email and password. The tabs across the top are your whole map.' },
            { type: 'table', headings: ['Tab', 'What it is for'], rows: [['Dashboard', 'Counts of organisations, care homes, users and residents, by status and by package.'], ['Organisations', 'Every care group: create, open, suspend and reactivate.'], ['Platform users', 'The people who can manage every organisation.'], ['Packages', 'What each subscription switches on, and how many organisations use it.'], ['Audit log', 'Who did what across the platform, newest first.']] },
          ],
        },
        {
          id: 'dashboard',
          title: 'Read the dashboard',
          summary: 'A quick check that the platform is healthy.',
          blocks: [
            { type: 'paragraph', text: 'The top cards show organisations, care homes, users and residents. Below them, **By status** and **By package** show how organisations are spread, and **Newest organisations** lists who joined most recently.' },
          ],
        },
      ],
    },
    {
      title: 'Organisations',
      sections: [
        {
          id: 'new-organisation',
          title: 'Create an organisation',
          summary: 'Register a new care group and invite its first administrator.',
          blocks: [
            { type: 'steps', items: ['Open **Organisations** and choose **New organisation**.', 'Enter the **Legal name**, **Trading name** and **Contact email**, and choose the **Package**.', 'Under **First administrator**, enter their first name, last name and email.', 'Save. The administrator is invited by email and sets their own password.'] },
            { type: 'callout', kind: 'note', text: 'The first administrator then invites everyone else from inside the organisation. You do not create ordinary users here.' },
          ],
        },
        {
          id: 'organisation-detail',
          title: 'Open, suspend or reactivate an organisation',
          summary: 'See an organisation\'s size and package, and stop or restore access.',
          blocks: [
            { type: 'paragraph', text: 'Choose an organisation to see its **Subscription package**, **Care homes**, **Users** and **Residents**.' },
            { type: 'list', items: ['**Suspend** stops its people signing in. Their records are kept.', '**Reactivate** restores access.', '**Resend invitation** sends the first administrator\'s invitation again if it was lost or expired.'] },
            { type: 'callout', kind: 'warning', text: 'Suspending locks out every person in that organisation at once. Check the name twice before you confirm.' },
          ],
        },
        {
          id: 'packages',
          title: 'Packages',
          summary: 'Which modules each subscription switches on.',
          blocks: [
            { type: 'paragraph', text: 'Open **Packages** to see what each one includes and how many organisations use it. To move an organisation to another package, open it and change its **Subscription package**; its modules update for everyone in it.' },
          ],
        },
      ],
    },
    {
      title: 'People and records',
      sections: [
        {
          id: 'platform-users',
          title: 'Platform users',
          summary: 'Add platform staff and reset a password.',
          blocks: [
            { type: 'steps', items: ['Open **Platform users** and choose **New platform user**.', 'Enter their **Full name** and **Email**, then save.', 'A **Temporary password** is shown once. Give it to them securely; they are asked to change it.'] },
            { type: 'paragraph', text: 'If someone is locked out, choose **Reset password** on their row to issue a new temporary one.' },
            { type: 'callout', kind: 'warning', text: 'Platform users can open every organisation. Add only the people who need it, and remove them when they leave.' },
          ],
        },
        {
          id: 'audit-log',
          title: 'Audit log',
          summary: 'Investigate who changed what.',
          blocks: [{ type: 'paragraph', text: 'Open **Audit log** to see each platform action with who did it and when, newest first. Use it to answer "who suspended this organisation?" or "when did that package change?".' }],
        },
      ],
    },
  ],
};
