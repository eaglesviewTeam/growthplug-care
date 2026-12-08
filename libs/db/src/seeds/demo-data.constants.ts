export const DEMO_PASSWORD = 'Welcome12345';
export const DEMO_ADMIN = { email: 'platform@growthplug.test', name: 'GrowthPlug Platform', password: 'Platform12345' };

export const DEMO_DEPARTMENTS = [
  { name: 'Management', code: 'MGT' },
  { name: 'Care', code: 'CARE' },
  { name: 'Administration', code: 'ADMIN' },
  { name: 'Housekeeping', code: 'HOUSE' },
  { name: 'Maintenance', code: 'MAINT' },
];

export const DEMO_REGIONS = [
  { name: 'South East', code: 'SE' },
  { name: 'Midlands', code: 'MID' },
  { name: 'North West', code: 'NW' },
];

interface DemoHome {
  name: string;
  code: string;
  regionCode: string;
  postcode: string;
  registeredBeds: number;
  operationalBeds: number;
  currentOccupancy: number;
  homeType: string;
  serviceType: string;
  managerKey?: string;
}

export const DEMO_HOMES: DemoHome[] = [
  { name: 'Oakfield House', code: 'OAK', regionCode: 'SE', postcode: 'BN1 4AB', registeredBeds: 42, operationalBeds: 40, currentOccupancy: 37, homeType: 'Residential', serviceType: 'Older people', managerKey: 'oakfield' },
  { name: 'Willow Court', code: 'WIL', regionCode: 'SE', postcode: 'BN2 8CD', registeredBeds: 36, operationalBeds: 36, currentOccupancy: 33, homeType: 'Nursing', serviceType: 'Older people', managerKey: 'willow' },
  { name: 'Elm Grove', code: 'ELM', regionCode: 'MID', postcode: 'B15 2TT', registeredBeds: 30, operationalBeds: 30, currentOccupancy: 26, homeType: 'Residential', serviceType: 'Dementia care', managerKey: 'elm' },
  { name: 'Birchwood Lodge', code: 'BIR', regionCode: 'MID', postcode: 'CV1 3GH', registeredBeds: 28, operationalBeds: 28, currentOccupancy: 25, homeType: 'Residential', serviceType: 'Older people' },
  { name: 'Mill Lane Care', code: 'MIL', regionCode: 'NW', postcode: 'M14 5LP', registeredBeds: 45, operationalBeds: 44, currentOccupancy: 40, homeType: 'Nursing', serviceType: 'Older people' },
  { name: 'Riverside Manor', code: 'RIV', regionCode: 'NW', postcode: 'L3 9QX', registeredBeds: 50, operationalBeds: 48, currentOccupancy: 44, homeType: 'Residential', serviceType: 'Older people' },
];

interface DemoPerson {
  key: string;
  firstName: string;
  lastName: string;
  email: string;
  jobTitle: string;
  assignments: Array<{ role: string; scope: 'ORGANISATION' | 'REGION' | 'CARE_HOME'; target?: string }>;
}

export const DEMO_USERS: DemoPerson[] = [
  { key: 'sarah', firstName: 'Sarah', lastName: 'Mitchell', email: 'sarah.mitchell@careplusparadise.test', jobTitle: 'Group Director', assignments: [{ role: 'organisation_administrator', scope: 'ORGANISATION' }] },
  { key: 'compliance', firstName: 'Kemi', lastName: 'Brown', email: 'kemi.brown@careplusparadise.test', jobTitle: 'Compliance Manager', assignments: [{ role: 'compliance_manager', scope: 'ORGANISATION' }] },
  { key: 'regional', firstName: 'Helen', lastName: 'Carter', email: 'helen.carter@careplusparadise.test', jobTitle: 'Regional Manager – South East', assignments: [{ role: 'regional_manager', scope: 'REGION', target: 'SE' }] },
  { key: 'oakfield', firstName: 'David', lastName: 'Okafor', email: 'david.okafor@careplusparadise.test', jobTitle: 'Registered Manager, Oakfield House', assignments: [{ role: 'care_home_manager', scope: 'CARE_HOME', target: 'OAK' }] },
  { key: 'willow', firstName: 'Maya', lastName: 'Singh', email: 'maya.singh@careplusparadise.test', jobTitle: 'Registered Manager, Willow Court', assignments: [{ role: 'care_home_manager', scope: 'CARE_HOME', target: 'WIL' }] },
  { key: 'elm', firstName: 'Tom', lastName: 'Reeves', email: 'tom.reeves@careplusparadise.test', jobTitle: 'Registered Manager, Elm Grove', assignments: [{ role: 'care_home_manager', scope: 'CARE_HOME', target: 'ELM' }] },
  { key: 'auditor', firstName: 'Ade', lastName: 'Bello', email: 'ade.bello@careplusparadise.test', jobTitle: 'Quality Auditor', assignments: [{ role: 'auditor', scope: 'ORGANISATION' }] },
  { key: 'joseph', firstName: 'Joseph', lastName: 'Mensah', email: 'joseph.mensah@careplusparadise.test', jobTitle: 'Care Assistant, Oakfield House', assignments: [{ role: 'staff_member', scope: 'CARE_HOME', target: 'OAK' }] },
  { key: 'coordinator', firstName: 'Grace', lastName: 'Wood', email: 'grace.wood@careplusparadise.test', jobTitle: 'Schedule Coordinator, Oakfield House', assignments: [{ role: 'rota_coordinator', scope: 'CARE_HOME', target: 'OAK' }] },
  { key: 'resources', firstName: 'Hannah', lastName: 'Price', email: 'hannah.price@careplusparadise.test', jobTitle: 'HR Administrator', assignments: [{ role: 'hr_administrator', scope: 'ORGANISATION' }] },
  { key: 'payroll', firstName: 'Peter', lastName: 'Lane', email: 'peter.lane@careplusparadise.test', jobTitle: 'Payroll Administrator', assignments: [{ role: 'payroll_administrator', scope: 'ORGANISATION' }] },
  { key: 'priya', firstName: 'Priya', lastName: 'Nair', email: 'priya.nair@careplusparadise.test', jobTitle: 'Care Assistant, Oakfield House', assignments: [{ role: 'staff_member', scope: 'CARE_HOME', target: 'OAK' }] },
];

type DemoStatus = 'COMPLIANT' | 'PARTIALLY_COMPLIANT' | 'NON_COMPLIANT' | 'NOT_ASSESSED';
interface DemoOutcome {
  status: DemoStatus;
  dueInDays: number;
  comment?: string;
}
const ok = (dueInDays: number): DemoOutcome => ({ status: 'COMPLIANT', dueInDays });
const partial = (dueInDays: number, comment: string): DemoOutcome => ({ status: 'PARTIALLY_COMPLIANT', dueInDays, comment });
const gap = (dueInDays: number, comment: string): DemoOutcome => ({ status: 'NON_COMPLIANT', dueInDays, comment });
const unassessed = (dueInDays: number): DemoOutcome => ({ status: 'NOT_ASSESSED', dueInDays });

interface DemoRequirement {
  title: string;
  /** CQC key questions the requirement contributes to. */
  cqcDomains: Array<'SAFE' | 'EFFECTIVE' | 'CARING' | 'RESPONSIVE' | 'WELL_LED'>;
  category: string;
  description: string;
  source: 'CQC' | 'LEGISLATION' | 'INTERNAL_POLICY';
  sourceReference: string;
  frequency: 'MONTHLY' | 'QUARTERLY' | 'ANNUALLY';
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  evidenceRequired: string;
  /** One outcome per home, in the order of DEMO_HOMES. */
  outcomes: DemoOutcome[];
}

export const DEMO_REQUIREMENTS: DemoRequirement[] = [
  {
    title: 'Fire safety arrangements', cqcDomains: ['SAFE', 'WELL_LED'], category: 'Health and safety', source: 'LEGISLATION', sourceReference: 'Regulatory Reform (Fire Safety) Order 2005', frequency: 'MONTHLY', riskLevel: 'HIGH',
    description: 'Alarms, extinguishers, escape routes and evacuation plans are tested and recorded.', evidenceRequired: 'Weekly alarm test log and latest risk assessment',
    outcomes: [ok(12), ok(8), partial(-3, 'Two extinguisher checks missed in October.'), ok(15), gap(-6, 'Escape route obstructed on second floor.'), ok(20)],
  },
  {
    title: 'Safe medicines management', cqcDomains: ['SAFE', 'EFFECTIVE'], category: 'Medicines management', source: 'CQC', sourceReference: 'Regulation 12 – Safe care and treatment', frequency: 'MONTHLY', riskLevel: 'CRITICAL',
    description: 'Medicines are ordered, stored, administered and disposed of safely.', evidenceRequired: 'Latest medication audit and MAR chart sample',
    outcomes: [partial(5, 'Audit open: two recording gaps.'), ok(9), ok(11), ok(14), partial(-2, 'Controlled drugs count late.'), ok(18)],
  },
  {
    title: 'Staff recruitment checks', cqcDomains: ['SAFE', 'WELL_LED'], category: 'Workforce and staffing', source: 'CQC', sourceReference: 'Regulation 19 – Fit and proper persons employed', frequency: 'QUARTERLY', riskLevel: 'HIGH',
    description: 'DBS, references and right-to-work checks are complete before staff start.', evidenceRequired: 'Recruitment file checklist',
    outcomes: [ok(40), ok(33), ok(55), unassessed(2), ok(61), ok(48)],
  },
  {
    title: 'Complaints handling', cqcDomains: ['RESPONSIVE', 'WELL_LED'], category: 'Care quality', source: 'CQC', sourceReference: 'Regulation 16 – Receiving and acting on complaints', frequency: 'QUARTERLY', riskLevel: 'MEDIUM',
    description: 'Complaints are acknowledged, investigated and answered within agreed times.', evidenceRequired: 'Complaints log extract',
    outcomes: [partial(25, 'Two cases answered late.'), ok(30), ok(35), ok(44), ok(52), partial(-1, 'Log not reviewed this quarter.')],
  },
  {
    title: 'Governance and oversight', cqcDomains: ['WELL_LED'], category: 'Governance and leadership', source: 'CQC', sourceReference: 'Regulation 17 – Good governance', frequency: 'QUARTERLY', riskLevel: 'HIGH',
    description: 'Leaders assess, monitor and improve quality with evidence of oversight.', evidenceRequired: 'Quarterly governance meeting minutes',
    outcomes: [gap(-9, 'No governance evidence this quarter.'), ok(22), ok(27), unassessed(4), ok(38), ok(41)],
  },
  {
    title: 'Infection prevention and control audit', cqcDomains: ['SAFE'], category: 'Infection prevention and control', source: 'INTERNAL_POLICY', sourceReference: 'IPC Policy v3', frequency: 'MONTHLY', riskLevel: 'HIGH',
    description: 'Cleaning schedules, PPE use and hand hygiene are audited.', evidenceRequired: 'Completed IPC audit',
    outcomes: [ok(10), ok(13), ok(16), ok(19), unassessed(6), ok(23)],
  },
  // More requirements so every CQC domain has data, plus two general ones with no CQC mapping.
  {
    title: 'Dignity and respect in daily care', cqcDomains: ['CARING'], category: 'Care quality', source: 'CQC', sourceReference: 'Regulation 10 – Dignity and respect', frequency: 'QUARTERLY', riskLevel: 'MEDIUM',
    description: 'People are treated with kindness and respect, and their privacy and dignity are protected.', evidenceRequired: 'Observation records and resident feedback',
    outcomes: [ok(28), ok(34), ok(38), ok(40), ok(47), ok(52)],
  },
  {
    title: 'Person-centred care plans', cqcDomains: ['RESPONSIVE', 'CARING'], category: 'Care quality', source: 'CQC', sourceReference: 'Regulation 9 – Person-centred care', frequency: 'MONTHLY', riskLevel: 'HIGH',
    description: 'Each person has a care plan that reflects their needs and preferences and is reviewed on time.', evidenceRequired: 'Care plan audit sample',
    outcomes: [ok(9), ok(12), ok(15), ok(18), ok(21), ok(24)],
  },
  {
    title: 'Consent to care and treatment', cqcDomains: ['EFFECTIVE'], category: 'Care quality', source: 'CQC', sourceReference: 'Regulation 11 – Need for consent', frequency: 'QUARTERLY', riskLevel: 'MEDIUM',
    description: 'Consent and mental capacity are recorded before care and treatment begin.', evidenceRequired: 'Capacity assessments and consent forms',
    outcomes: [ok(30), ok(36), ok(42), partial(9, 'Capacity assessments missing for two residents.'), ok(55), ok(61)],
  },
  {
    title: 'Nutrition and hydration', cqcDomains: ['EFFECTIVE', 'CARING'], category: 'Care quality', source: 'CQC', sourceReference: 'Regulation 14 – Meeting nutritional and hydration needs', frequency: 'MONTHLY', riskLevel: 'MEDIUM',
    description: 'People have enough to eat and drink, and those at risk are monitored.', evidenceRequired: 'Food and fluid charts, weight records',
    outcomes: [ok(14), ok(16), ok(17), ok(20), ok(23), ok(26)],
  },
  {
    title: 'Safeguarding adults procedures', cqcDomains: ['SAFE'], category: 'Safeguarding', source: 'CQC', sourceReference: 'Regulation 13 – Safeguarding from abuse and improper treatment', frequency: 'MONTHLY', riskLevel: 'CRITICAL',
    description: 'Staff recognise and report abuse, and referrals are made and followed up promptly.', evidenceRequired: 'Safeguarding log and training matrix',
    outcomes: [ok(11), ok(13), ok(16), ok(18), partial(5, 'One referral logged late.'), ok(24)],
  },
  {
    title: 'Staff training and competence', cqcDomains: ['EFFECTIVE', 'SAFE'], category: 'Workforce and staffing', source: 'CQC', sourceReference: 'Regulation 18 – Staffing', frequency: 'QUARTERLY', riskLevel: 'HIGH',
    description: 'Staff have the training, supervision and appraisal they need for their role.', evidenceRequired: 'Training matrix and supervision records',
    outcomes: [ok(31), ok(35), partial(8, 'Manual handling refreshers overdue.'), ok(44), ok(50), ok(57)],
  },
  {
    title: 'Duty of candour', cqcDomains: ['WELL_LED', 'RESPONSIVE'], category: 'Governance and leadership', source: 'CQC', sourceReference: 'Regulation 20 – Duty of candour', frequency: 'ANNUALLY', riskLevel: 'MEDIUM',
    description: 'People are told promptly and honestly when something goes wrong, with an apology and next steps.', evidenceRequired: 'Duty of candour letters and incident log',
    outcomes: [ok(90), ok(96), ok(101), ok(110), ok(118), ok(125)],
  },
  {
    title: 'Premises and equipment safety', cqcDomains: ['SAFE'], category: 'Health and safety', source: 'CQC', sourceReference: 'Regulation 15 – Premises and equipment', frequency: 'MONTHLY', riskLevel: 'HIGH',
    description: 'Premises and equipment are clean, safe, maintained and fit for purpose.', evidenceRequired: 'Maintenance log and equipment service records',
    outcomes: [ok(13), partial(5, 'Two hoists due a service.'), ok(18), ok(21), ok(24), gap(-3, 'Water temperature checks missed this month.')],
  },
  {
    title: 'Staff wellbeing and engagement', cqcDomains: ['CARING', 'WELL_LED'], category: 'Governance and leadership', source: 'INTERNAL_POLICY', sourceReference: 'Staff Wellbeing Policy v2', frequency: 'QUARTERLY', riskLevel: 'LOW',
    description: 'Staff feel supported, can speak up and have access to wellbeing support.', evidenceRequired: 'Staff survey results and one-to-one records',
    outcomes: [ok(33), ok(39), ok(43), ok(48), ok(54), ok(60)],
  },
  {
    title: 'Contractor and visitor sign-in', cqcDomains: [], category: 'Health and safety', source: 'INTERNAL_POLICY', sourceReference: 'Site Access Policy', frequency: 'MONTHLY', riskLevel: 'LOW',
    description: 'Contractors and visitors sign in and out and are briefed on site rules.', evidenceRequired: 'Visitor book sample',
    outcomes: [ok(15), ok(17), ok(19), ok(22), ok(25), partial(6, 'Visitor book not completed at weekends.')],
  },
  {
    title: 'Care records and data protection', cqcDomains: [], category: 'Governance and leadership', source: 'LEGISLATION', sourceReference: 'UK GDPR and Data Protection Act 2018', frequency: 'ANNUALLY', riskLevel: 'MEDIUM',
    description: 'Personal data is stored securely, access is controlled and retention rules are followed.', evidenceRequired: 'Data protection audit and access logs',
    outcomes: [ok(120), partial(30, 'Two unlocked records cabinets found.'), ok(130), ok(140), ok(150), ok(160)],
  },
];

export const DEMO_STAFF_TASKS = [
  { title: 'Sign off the weekly fire alarm test', description: 'Record the test in the fire log and sign it.', dueInDays: 0 },
  { title: 'Read the updated medication policy', description: 'Read it and tell your manager if anything is unclear.', dueInDays: 3 },
  { title: 'Check the first aid kit in the lounge', description: 'Replace anything that is out of date.', dueInDays: -2 },
];

export const DEMO_AUDIT_TEMPLATE = {
  name: 'Medication management audit',
  category: 'Medicines management',
  passMark: 85,
  sections: [
    {
      title: 'Storage and stock',
      questions: [
        { text: 'Is the medicines trolley locked and secured when not in use?', answerType: 'YES_NO', isCritical: true, weight: 3 },
        { text: 'Is the fridge temperature log complete for the last 7 days?', answerType: 'YES_NO_NA', weight: 1, evidenceRequired: true },
        { text: 'Why was the trolley left unlocked?', answerType: 'TEXT', weight: 0, required: true, visibleWhen: { questionNumber: 1, value: 'NO' } },
        { text: 'How are controlled drugs counted?', answerType: 'SINGLE_CHOICE', weight: 2, options: [{ label: 'Two staff, every shift', score: 100 }, { label: 'Two staff, daily', score: 60 }, { label: 'One staff member', score: 0 }] },
        { text: 'Rate how clean and tidy the medicines room is', answerType: 'RATING_SCALE', weight: 2 },
      ],
    },
    {
      title: 'Records',
      questions: [
        { text: 'Are MAR charts signed with no gaps?', answerType: 'COMPLIANT_NON_COMPLIANT', weight: 3 },
        { text: 'How many missed doses were recorded this month?', answerType: 'NUMBER', weight: 0, required: false },
        { text: 'Auditor notes', answerType: 'TEXT', weight: 0, required: false },
        { text: 'Auditor signature', answerType: 'SIGNATURE', weight: 0, required: true },
      ],
    },
  ],
};

/** Corrective actions that show every stage of the workflow on a fresh demo database. */
export const DEMO_CORRECTIVE_ACTIONS = [
  { home: 'OAK', title: 'Replace the faulty call bell in room 12', description: 'The call bell in room 12 does not sound at the nurse station.', priority: 'HIGH', owner: 'priya', manager: 'oakfield', dueInDays: -4, status: 'IN_PROGRESS', progress: 40, plan: 'Book the electrician, replace the unit, test with the night team.', verify: 'A photo of the new unit and a signed test record.' },
  { home: 'OAK', title: 'Update the fire evacuation plan for the east wing', description: 'The evacuation plan still shows the old stairwell.', priority: 'MEDIUM', owner: 'priya', manager: 'oakfield', dueInDays: 9, status: 'ASSIGNED', progress: 0, plan: 'Redraw the plan and brief all staff.', verify: 'The signed plan and the briefing sign-in sheet.' },
  { home: 'ELM', title: 'Agree who owns the medicines fridge checks', description: 'Nobody has been recording the fridge temperature on weekends.', priority: 'HIGH', owner: null, manager: 'elm', dueInDays: 3, status: 'OPEN', progress: 0, plan: null, verify: null },
  { home: 'WIL', title: 'Refresh the moving and handling risk assessments', description: 'Three assessments are over a year old.', priority: 'MEDIUM', owner: 'willow', manager: 'willow', dueInDays: 6, status: 'SUBMITTED', progress: 100, plan: 'Reassess the three residents and update the care plans.', verify: 'The three updated assessments.' },
] as const;
