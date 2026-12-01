/**
 * Demo framework content: the CQC single assessment framework quality statements and the fundamental-standards
 * regulations. Real organisations enter and maintain their own in Compliance > CQC; check any wording against
 * CQC's current published framework before relying on it.
 */
export type DemoCqcDomain = 'SAFE' | 'EFFECTIVE' | 'CARING' | 'RESPONSIVE' | 'WELL_LED';

export const DEMO_FRAMEWORK = {
  name: 'CQC single assessment framework',
  description: 'Quality statements grouped under the five CQC key questions.',
};

export const DEMO_QUALITY_STATEMENTS: Array<{ domain: DemoCqcDomain; reference: string; title: string }> = [
  { domain: 'SAFE', reference: 'S1', title: 'Learning culture' },
  { domain: 'SAFE', reference: 'S2', title: 'Safe systems, pathways and transitions' },
  { domain: 'SAFE', reference: 'S3', title: 'Safeguarding' },
  { domain: 'SAFE', reference: 'S4', title: 'Involving people to manage risks' },
  { domain: 'SAFE', reference: 'S5', title: 'Safe environments' },
  { domain: 'SAFE', reference: 'S6', title: 'Safe and effective staffing' },
  { domain: 'SAFE', reference: 'S7', title: 'Infection prevention and control' },
  { domain: 'SAFE', reference: 'S8', title: 'Medicines optimisation' },
  { domain: 'EFFECTIVE', reference: 'E1', title: 'Assessing needs' },
  { domain: 'EFFECTIVE', reference: 'E2', title: 'Delivering evidence-based care and treatment' },
  { domain: 'EFFECTIVE', reference: 'E3', title: 'How staff, teams and services work together' },
  { domain: 'EFFECTIVE', reference: 'E4', title: 'Supporting people to live healthier lives' },
  { domain: 'EFFECTIVE', reference: 'E5', title: 'Monitoring and improving outcomes' },
  { domain: 'EFFECTIVE', reference: 'E6', title: 'Consent to care and treatment' },
  { domain: 'CARING', reference: 'C1', title: 'Kindness, compassion and dignity' },
  { domain: 'CARING', reference: 'C2', title: 'Treating people as individuals' },
  { domain: 'CARING', reference: 'C3', title: 'Independence, choice and control' },
  { domain: 'CARING', reference: 'C4', title: "Responding to people's immediate needs" },
  { domain: 'CARING', reference: 'C5', title: 'Workforce wellbeing and enablement' },
  { domain: 'RESPONSIVE', reference: 'R1', title: 'Person-centred care' },
  { domain: 'RESPONSIVE', reference: 'R2', title: 'Care provision, integration and continuity' },
  { domain: 'RESPONSIVE', reference: 'R3', title: 'Providing information' },
  { domain: 'RESPONSIVE', reference: 'R4', title: 'Listening to and involving people' },
  { domain: 'RESPONSIVE', reference: 'R5', title: 'Equity in access' },
  { domain: 'RESPONSIVE', reference: 'R6', title: 'Equity in experience and outcomes' },
  { domain: 'RESPONSIVE', reference: 'R7', title: 'Planning for the future' },
  { domain: 'WELL_LED', reference: 'W1', title: 'Shared direction and culture' },
  { domain: 'WELL_LED', reference: 'W2', title: 'Capable, compassionate and inclusive leaders' },
  { domain: 'WELL_LED', reference: 'W3', title: 'Freedom to speak up' },
  { domain: 'WELL_LED', reference: 'W4', title: 'Workforce equality, diversity and inclusion' },
  { domain: 'WELL_LED', reference: 'W5', title: 'Governance, management and sustainability' },
  { domain: 'WELL_LED', reference: 'W6', title: 'Partnerships and communities' },
  { domain: 'WELL_LED', reference: 'W7', title: 'Learning, improvement and innovation' },
  { domain: 'WELL_LED', reference: 'W8', title: 'Environmental sustainability' },
];

export const DEMO_REGULATIONS: Array<{ reference: string; title: string }> = [
  { reference: 'Regulation 9', title: 'Person-centred care' },
  { reference: 'Regulation 10', title: 'Dignity and respect' },
  { reference: 'Regulation 11', title: 'Need for consent' },
  { reference: 'Regulation 12', title: 'Safe care and treatment' },
  { reference: 'Regulation 13', title: 'Safeguarding service users from abuse and improper treatment' },
  { reference: 'Regulation 14', title: 'Meeting nutritional and hydration needs' },
  { reference: 'Regulation 15', title: 'Premises and equipment' },
  { reference: 'Regulation 16', title: 'Receiving and acting on complaints' },
  { reference: 'Regulation 17', title: 'Good governance' },
  { reference: 'Regulation 18', title: 'Staffing' },
  { reference: 'Regulation 19', title: 'Fit and proper persons employed' },
  { reference: 'Regulation 20', title: 'Duty of candour' },
];

export const DEMO_KLOE_FRAMEWORK = {
  name: 'CQC key lines of enquiry (adult social care)',
  description: 'The key lines of enquiry grouped under the five key questions.',
};

/** Demo KLOE wording from memory of the adult social care KLOEs. Check it against CQC's published text before relying on it. */
export const DEMO_KLOES: Array<{ domain: DemoCqcDomain; reference: string; question: string }> = [
  { domain: 'SAFE', reference: 'S1', question: 'How do systems, processes and practices safeguard people from abuse?' },
  { domain: 'SAFE', reference: 'S2', question: 'How are risks to people assessed and their safety monitored and managed so they are supported to stay safe and their freedom is respected?' },
  { domain: 'SAFE', reference: 'S3', question: 'How does the service make sure that there are sufficient numbers of suitable staff to keep people safe and meet their needs?' },
  { domain: 'SAFE', reference: 'S4', question: 'How does the service ensure that medicines are managed safely?' },
  { domain: 'SAFE', reference: 'S5', question: 'How well are people protected by the prevention and control of infection?' },
  { domain: 'SAFE', reference: 'S6', question: 'How does the service ensure that lessons are learned and improvements made when things go wrong?' },
  { domain: 'EFFECTIVE', reference: 'E1', question: "Are people's care, treatment and support needs assessed and their care delivered in line with evidence-based guidance, standards and best practice?" },
  { domain: 'EFFECTIVE', reference: 'E2', question: 'How does the service make sure that staff have the skills, knowledge and experience to deliver effective care, support and treatment?' },
  { domain: 'EFFECTIVE', reference: 'E3', question: 'How are people supported to eat and drink enough to maintain a balanced diet?' },
  { domain: 'EFFECTIVE', reference: 'E4', question: 'How well do staff, teams and services within and across organisations work together to deliver effective care, support and treatment?' },
  { domain: 'EFFECTIVE', reference: 'E5', question: 'How are people supported to live healthier lives, have access to healthcare services and receive ongoing healthcare support?' },
  { domain: 'EFFECTIVE', reference: 'E6', question: 'Is consent to care and treatment always sought in line with legislation and guidance?' },
  { domain: 'CARING', reference: 'C1', question: 'How does the service ensure that people are treated with kindness, respect and compassion, and that they are given emotional support when needed?' },
  { domain: 'CARING', reference: 'C2', question: 'How does the service support people to express their views and be actively involved in making decisions about their care, support and treatment as far as possible?' },
  { domain: 'CARING', reference: 'C3', question: "How are people's privacy, dignity and independence respected and promoted?" },
  { domain: 'RESPONSIVE', reference: 'R1', question: 'How do people receive personalised care that is responsive to their needs?' },
  { domain: 'RESPONSIVE', reference: 'R2', question: "How are people's concerns and complaints listened and responded to and used to improve the quality of care?" },
  { domain: 'RESPONSIVE', reference: 'R3', question: 'How does the service support people at the end of their life?' },
  { domain: 'WELL_LED', reference: 'W1', question: 'Is there a clear vision and credible strategy to deliver high quality care and support, and promote a positive culture that is person-centred, open, inclusive and empowering?' },
  { domain: 'WELL_LED', reference: 'W2', question: 'Does the governance framework ensure that responsibilities are clear and that quality performance, risks and regulatory requirements are understood and managed?' },
  { domain: 'WELL_LED', reference: 'W3', question: 'How are the people who use the service, the public and staff engaged and involved?' },
  { domain: 'WELL_LED', reference: 'W4', question: 'How does the service continuously learn, improve, innovate and ensure sustainability?' },
  { domain: 'WELL_LED', reference: 'W5', question: 'How well does the service work in partnership with other agencies?' },
];

/** Links for each DEMO_REQUIREMENTS entry, by title: quality statement, KLOE and regulation references. */
export const DEMO_REQUIREMENT_LINKS: Record<string, { statements: string[]; kloes: string[]; regulations: string[] }> = {
  'Fire safety arrangements': { statements: ['S5'], kloes: ['S2'], regulations: ['Regulation 15'] },
  'Safe medicines management': { statements: ['S8'], kloes: ['S4'], regulations: ['Regulation 12'] },
  'Staff recruitment checks': { statements: ['S6'], kloes: ['S3'], regulations: ['Regulation 19'] },
  'Complaints handling': { statements: ['R4'], kloes: ['R2'], regulations: ['Regulation 16'] },
  'Governance and oversight': { statements: ['W5'], kloes: ['W2'], regulations: ['Regulation 17'] },
  'Infection prevention and control audit': { statements: ['S7'], kloes: ['S5'], regulations: ['Regulation 12'] },
  'Dignity and respect in daily care': { statements: ['C1'], kloes: ['C3'], regulations: ['Regulation 10'] },
  'Person-centred care plans': { statements: ['R1'], kloes: ['R1'], regulations: ['Regulation 9'] },
  'Consent to care and treatment': { statements: ['E6'], kloes: ['E6'], regulations: ['Regulation 11'] },
  'Nutrition and hydration': { statements: ['E2'], kloes: ['E3'], regulations: ['Regulation 14'] },
  'Safeguarding adults procedures': { statements: ['S3'], kloes: ['S1'], regulations: ['Regulation 13'] },
  'Staff training and competence': { statements: ['S6', 'E3'], kloes: ['E2'], regulations: ['Regulation 18'] },
  'Duty of candour': { statements: ['W1', 'R4'], kloes: ['W1'], regulations: ['Regulation 20'] },
  'Premises and equipment safety': { statements: ['S5'], kloes: ['S2'], regulations: ['Regulation 15'] },
  'Staff wellbeing and engagement': { statements: ['C5', 'W2'], kloes: ['W3'], regulations: [] },
};
