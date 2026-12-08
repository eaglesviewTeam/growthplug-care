import type { CareFormAnswers } from '@growthplug-care/shared-types';

export interface DemoCarer {
  key: string;
  firstName: string;
  lastName: string;
  email: string;
  jobTitle: string;
  role: string;
  home: string;
}

/** Added by the People demo data, so they also reach a demo organisation seeded before it existed. */
export const DEMO_PEOPLE_STAFF: DemoCarer[] = [
  { key: 'deputy', firstName: 'Nadia', lastName: 'Cole', email: 'nadia.cole@careplusparadise.test', jobTitle: 'Deputy Manager, Oakfield House', role: 'deputy_home_manager', home: 'OAK' },
  { key: 'amara', firstName: 'Amara', lastName: 'Okoye', email: 'amara.okoye@careplusparadise.test', jobTitle: 'Night Care Assistant, Oakfield House', role: 'staff_member', home: 'OAK' },
  { key: 'lena', firstName: 'Lena', lastName: 'Hart', email: 'lena.hart@careplusparadise.test', jobTitle: 'Care Assistant, Willow Court', role: 'staff_member', home: 'WIL' },
  { key: 'samuel', firstName: 'Samuel', lastName: 'Obi', email: 'samuel.obi@careplusparadise.test', jobTitle: 'Care Assistant, Elm Grove', role: 'staff_member', home: 'ELM' },
];

/** Which residents (by surname) each carer looks after. */
export const DEMO_ASSIGNMENTS: Record<string, string[]> = {
  priya: ['Ellis', 'Adeyemi'],
  joseph: ['Ellis', 'Adeyemi'],
  amara: ['Ellis', 'Adeyemi'],
  lena: ['Kowalski', 'Doyle'],
  samuel: ['Banerjee'],
  // Managers and the deputy see their own home's residents under My residents; the director sees one from each home.
  oakfield: ['Ellis', 'Adeyemi', 'Reid', 'Clarke'],
  deputy: ['Ellis', 'Adeyemi', 'Clarke'],
  willow: ['Kowalski', 'Doyle'],
  elm: ['Banerjee'],
  sarah: ['Ellis', 'Kowalski', 'Banerjee'],
};

export const DEMO_NEW_PLANS = [
  { resident: 'Adeyemi', domain: 'Skin integrity', title: 'Protecting skin and repositioning', status: 'ACTIVE' as const, author: 'oakfield', goals: 'Keep his skin whole.', interventions: 'Reposition every two hours. Check heels and sacrum at each wash. Air mattress on.' },
  { resident: 'Doyle', domain: 'Personal care', title: 'Morning routine and shaving', status: 'ACTIVE' as const, author: 'willow', goals: 'Start the day feeling like himself.', interventions: 'He shaves himself if the things are laid out. Prompt, then step back.' },
  { resident: 'Banerjee', domain: 'Nutrition and hydration', title: 'Encouraging food and drink', status: 'ACTIVE' as const, author: 'elm', goals: 'Stop further weight loss.', interventions: 'Small meals often. Finger food. Sit with her while she eats.' },
  { resident: 'Banerjee', domain: 'Communication', title: 'Helping her be understood', status: 'DRAFT' as const, author: 'elm', goals: 'Reduce distress when words are hard to find.', interventions: 'One question at a time. Allow time. Use the picture cards.' },
];

export const DEMO_PLAN_ACTIVITIES: Record<string, { title: string; dueTime: string; instructions: string }[]> = {
  'Skin integrity': [{ title: 'Reposition and check skin', dueTime: '10:00', instructions: 'Note any redness.' }, { title: 'Apply barrier cream', dueTime: '18:00', instructions: 'After washing.' }],
  'Personal care': [{ title: 'Lay out shaving things', dueTime: '08:30', instructions: 'Prompt, then give him time.' }],
  'Nutrition and hydration': [{ title: 'Offer a snack and record intake', dueTime: '15:30', instructions: 'Finger food works best.' }],
  'Mobility and falls': [{ title: 'Check footwear and walk to lunch', dueTime: '12:00', instructions: 'Frame within reach.' }],
};

export const DEMO_ACTIVITY_NOTES = {
  REFUSED: 'Declined today. Offered again later.',
  NOT_DONE: 'Resident was with a visitor.',
  DONE: ['Went well, in good spirits.', 'Needed a little encouragement.', 'Managed most of it independently.'],
};

export const DEMO_DIAGNOSES: Record<string, { condition: string; yearsAgo: number; notes?: string }[]> = {
  Ellis: [{ condition: 'Type 2 diabetes', yearsAgo: 12, notes: 'Diet and tablet controlled.' }, { condition: 'Osteoarthritis', yearsAgo: 8 }],
  Adeyemi: [{ condition: 'Vascular dementia', yearsAgo: 3 }],
  Kowalski: [{ condition: 'Parkinson’s disease', yearsAgo: 6 }],
  Doyle: [{ condition: 'High blood pressure', yearsAgo: 10 }],
  Banerjee: [{ condition: 'Alzheimer’s disease', yearsAgo: 4 }],
};

export const DEMO_MEDICATIONS: Record<string, { name: string; dose: string; route: string; frequency: string; reason: string }[]> = {
  Ellis: [{ name: 'Metformin', dose: '500 mg', route: 'Oral', frequency: 'Twice a day with food', reason: 'Diabetes' }, { name: 'Paracetamol', dose: '1 g', route: 'Oral', frequency: 'When needed, up to four times a day', reason: 'Joint pain' }],
  Adeyemi: [{ name: 'Atorvastatin', dose: '20 mg', route: 'Oral', frequency: 'At night', reason: 'Vascular protection' }],
  Kowalski: [{ name: 'Co-careldopa', dose: '25/100 mg', route: 'Oral', frequency: 'Four times a day, on time', reason: 'Parkinson’s disease' }],
  Doyle: [{ name: 'Amlodipine', dose: '5 mg', route: 'Oral', frequency: 'Once a day', reason: 'Blood pressure' }],
  Banerjee: [{ name: 'Donepezil', dose: '10 mg', route: 'Oral', frequency: 'At night', reason: 'Alzheimer’s disease' }],
};

/** Answers to the default care forms, keyed by form. */
export const DEMO_FORM_ANSWERS: Record<string, CareFormAnswers> = {
  'pre-admission': { reason: 'Needs help day and night after two falls at home.', 'current-setting': 'Own home', urgency: 'Within a month', 'main-needs': 'Washing, dressing, mobility and medication.', risks: 'Falls when getting up at night.', 'can-meet': true },
  'initial-admission': { arrived: '2026-02-10', condition: 'Alert and settled. Tired after the journey.', skin: false, belongings: true, immediate: 'Show the call bell, check fluids and complete the falls assessment.', consent: 'From the resident' },
  'about-me': { 'preferred-name': 'By my first name', 'life-story': 'Worked in a school kitchen for twenty years. Two children.', language: 'English', likes: 'Radio, the garden and a proper cup of tea.', dislikes: 'Being rushed.', routine: 'Up at eight, a rest after lunch.', diet: 'Porridge for breakfast. Not keen on fish.' },
  'medical-history': { conditions: 'See the diagnosis list.', admissions: 'One short stay after a fall.', infection: false },
  'medication-information': { takes: true, support: 'Staff administer', swallow: false, covert: false },
  'personal-care': { washing: 'Needs one carer', dressing: 'Needs prompting', 'bathing-preference': 'Shower', oral: 'Needs prompting', dentures: true, grooming: 'Likes hair set on Fridays.' },
  'mobility-aids': { 'uses-aid': true, aids: ['Walking frame'], transfers: 'Needs one carer', falls: 2, stairs: false },
  'bladder-bowel': { bladder: 'Occasional accidents', products: 'Light pads at night', bowel: 'Continent', pattern: 'Most mornings', toileting: 'Needs prompting' },
};

export interface DemoResponse {
  resident: string;
  form: string;
  status: 'APPROVED' | 'PENDING' | 'REJECTED';
  by: string;
  daysAgo: number;
  changes?: CareFormAnswers;
  note?: string;
}

const complete = (resident: string, by: string, forms: string[]): DemoResponse[] => forms.map((form, index) => ({ resident, form, status: 'APPROVED', by, daysAgo: 40 - index }));

export const DEMO_RESPONSES: DemoResponse[] = [
  ...complete('Ellis', 'oakfield', ['pre-admission', 'initial-admission', 'about-me', 'medical-history', 'medication-information', 'personal-care', 'mobility-aids']),
  ...complete('Adeyemi', 'oakfield', ['pre-admission', 'initial-admission', 'medical-history', 'medication-information', 'bladder-bowel']),
  ...complete('Kowalski', 'willow', ['pre-admission', 'initial-admission', 'about-me', 'mobility-aids']),
  ...complete('Doyle', 'willow', ['pre-admission', 'initial-admission']),
  ...complete('Banerjee', 'elm', ['pre-admission', 'about-me', 'medication-information']),
  { resident: 'Ellis', form: 'personal-care', status: 'PENDING', by: 'priya', daysAgo: 0, changes: { washing: 'Needs two carers', grooming: 'Shoulder is sore, so she needs more help this week.' } },
  { resident: 'Adeyemi', form: 'about-me', status: 'PENDING', by: 'joseph', daysAgo: 1, changes: { 'preferred-name': 'George', likes: 'Highlife music and watching football.' } },
  { resident: 'Kowalski', form: 'mobility-aids', status: 'PENDING', by: 'lena', daysAgo: 0, changes: { aids: ['Wheelchair', 'Stand aid'], transfers: 'Needs two carers', falls: 1 } },
  { resident: 'Doyle', form: 'about-me', status: 'REJECTED', by: 'lena', daysAgo: 3, changes: { 'preferred-name': 'Frank' }, note: 'Please add what he enjoys and his usual routine.' },
];

export const DEMO_CHANGE_REQUESTS = [
  { resident: 'Ellis', domain: 'Mobility and falls', by: 'priya', description: 'She is now unsteady first thing. Could one carer walk with her to the bathroom as well?' },
  { resident: 'Kowalski', domain: 'Mobility and falls', by: 'lena', description: 'The standing aid is hard for her in the afternoons. Please review whether a hoist is needed.' },
];

export const DEMO_HANDOVERS = [
  { resident: 'Ellis', by: 'priya', hoursAgo: 20, note: 'Ate half her lunch. Blood sugar checked and within her usual range.', important: false, readBy: ['joseph'] },
  { resident: 'Ellis', by: 'joseph', hoursAgo: 9, note: 'Complained of a sore left shoulder at bedtime. Please watch when helping her dress.', important: true, readBy: [] },
  { resident: 'Adeyemi', by: 'amara', hoursAgo: 5, note: 'Awake twice in the night. Settled with a warm drink. Repositioned at 02:00.', important: false, readBy: [] },
  { resident: 'Kowalski', by: 'lena', hoursAgo: 4, note: 'Medication given on time. Blood pressure was low this morning; manager told.', important: true, readBy: ['willow'] },
  { resident: 'Banerjee', by: 'samuel', hoursAgo: 7, note: 'Took more fluid when sitting with others at tea.', important: false, readBy: [] },
];

export interface DemoHomeShift {
  home: string;
  person: string | null;
  day: number;
  template: 'EARLY' | 'LONG_DAY' | 'LATE' | 'NIGHT';
}

const week = (home: string, person: string, template: DemoHomeShift['template'], days: number[]): DemoHomeShift[] => days.map((day) => ({ home, person, day, template }));

export const DEMO_HOME_SHIFTS: DemoHomeShift[] = [
  ...week('OAK', 'amara', 'NIGHT', [0, 1, 3, 4]),
  ...week('WIL', 'lena', 'EARLY', [0, 1, 2, 4, 5]),
  ...week('ELM', 'samuel', 'LONG_DAY', [0, 2, 3, 5]),
  ...week('OAK', 'deputy', 'EARLY', [1, 2, 3]),
  { home: 'WIL', person: null, day: 1, template: 'NIGHT' },
  { home: 'ELM', person: null, day: 1, template: 'LATE' },
];
