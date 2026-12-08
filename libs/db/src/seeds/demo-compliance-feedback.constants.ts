import type { DemoCompliment, DemoInspectionOutcome, DemoLesson } from './compliance-feedback.types';

/** Official CQC ratings for each home, as recorded from the published reports. */
export const DEMO_INSPECTION_OUTCOMES: DemoInspectionOutcome[] = [
  { home: 'OAK', monthsAgo: 18, overall: 'GOOD', domains: { SAFE: 'GOOD', EFFECTIVE: 'GOOD', CARING: 'OUTSTANDING', RESPONSIVE: 'GOOD', WELL_LED: 'GOOD' }, summary: 'People were safe and well cared for. Staff knew people well and were kind.' },
  { home: 'WIL', monthsAgo: 11, overall: 'REQUIRES_IMPROVEMENT', domains: { SAFE: 'REQUIRES_IMPROVEMENT', EFFECTIVE: 'GOOD', CARING: 'GOOD', RESPONSIVE: 'GOOD', WELL_LED: 'REQUIRES_IMPROVEMENT' }, summary: 'Medicines records had gaps and audits did not always pick them up.' },
  { home: 'ELM', monthsAgo: 26, overall: 'GOOD', domains: { SAFE: 'GOOD', EFFECTIVE: 'GOOD', CARING: 'GOOD', RESPONSIVE: 'GOOD', WELL_LED: 'GOOD' }, summary: 'A well-run home with a stable staff team.' },
  { home: 'MIL', monthsAgo: 7, overall: 'GOOD', domains: { SAFE: 'GOOD', EFFECTIVE: 'GOOD', CARING: 'GOOD', RESPONSIVE: 'OUTSTANDING', WELL_LED: 'GOOD' }, summary: 'Activities and end of life care were a real strength.' },
];

export const DEMO_COMPLIMENTS: DemoCompliment[] = [
  { home: 'OAK', daysAgo: 2, providerType: 'Family member or friend', providerName: 'Linda Shaw', channel: 'Letter or card', nature: 'Care and kindness', details: 'Thank you for the care you gave Dad in his last weeks. Nothing was ever too much trouble.', receivedBy: 'oakfield', staff: ['joseph', 'priya'], acknowledged: true, shared: true },
  { home: 'OAK', daysAgo: 6, providerType: 'Resident', providerName: 'Mary Collins', channel: 'In person', nature: 'Food and dining', details: 'The Sunday roast was the best I have had in years.', receivedBy: 'oakfield', staff: [], acknowledged: true, shared: false },
  { home: 'WIL', daysAgo: 10, providerType: 'Health or social care professional', providerName: 'District nurse team', channel: 'Email', nature: 'Communication', details: 'Staff had everything ready for our visit and the handover notes were clear.', receivedBy: 'willow', staff: [], acknowledged: false, shared: false },
  { home: 'ELM', daysAgo: 20, providerType: 'Visitor', providerName: null, channel: 'Online review', nature: 'Environment and cleanliness', details: 'Bright, clean and welcoming every time I visit.', receivedBy: 'elm', staff: [], acknowledged: true, shared: true },
  { home: 'ELM', daysAgo: 45, providerType: 'Family member or friend', providerName: 'Owen Price', channel: 'Phone', nature: 'Activities and social life', details: 'Mum loved the music afternoon and has not stopped talking about it.', receivedBy: 'elm', staff: [], acknowledged: true, shared: false },
];

/** Lessons from inspections, audits and feedback, some shared with every home. */
export const DEMO_LESSONS: DemoLesson[] = [
  {
    home: 'OAK', daysAgo: 3, title: 'Track training refreshers against the matrix', sourceGroup: 'INSPECTION', actionTitle: 'Update safeguarding training', shareScope: 'ALL_HOMES', status: 'SHARED', owner: 'compliance',
    whatHappened: 'The mock inspection found safeguarding refreshers had lapsed for several staff.',
    whatWeLearned: 'Refresher dates were held in a separate spreadsheet nobody checked.',
    whatWeWillChange: 'Refresher dates live on the training matrix with an alert 30 days before expiry.',
  },
  {
    home: 'MIL', daysAgo: 5, title: 'Widen the medicines audit sample', sourceGroup: 'AUDIT', actionTitle: 'Improve medication audit process', shareScope: 'ALL_HOMES', status: 'SHARED', owner: 'compliance',
    whatHappened: 'Recording gaps on medicine charts were missed by the monthly audit.',
    whatWeLearned: 'Checking five charts a month was too few to catch patterns.',
    whatWeWillChange: 'Audit at least ten charts and add a second check at handover.',
  },
  {
    home: 'OAK', daysAgo: 8, title: 'Tell families before a room move', sourceGroup: 'FEEDBACK', shareScope: 'HOME', status: 'SHARED', owner: 'oakfield',
    whatHappened: 'A family found out about a room move only when they arrived to visit.',
    whatWeLearned: 'Room moves had no step to contact the next of kin.',
    whatWeWillChange: 'The room move checklist now starts with a call to the next of kin.',
  },
  {
    home: 'ELM', daysAgo: 1, title: 'Update evacuation plans after layout changes', sourceGroup: 'INSPECTION', actionTitle: 'Review fire evacuation procedures', shareScope: 'HOME', status: 'DRAFT', owner: 'elm',
    whatHappened: 'The fire service found evacuation plans did not match the new layout.',
    whatWeLearned: 'Building works did not trigger a review of the plans.',
    whatWeWillChange: 'Any building work now includes a fire plan review before sign-off.',
  },
];
