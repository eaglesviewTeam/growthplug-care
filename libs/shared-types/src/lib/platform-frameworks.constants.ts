import type { CqcDomain } from './enums.types';

/**
 * Frameworks GrowthPlug Care provides to every organisation. An organisation can adjust or archive their items, but
 * not delete the framework, and can reset it to this template when the platform wording is updated. The wording is a
 * working summary; check it against CQC's current published text before relying on it.
 */
export interface PlatformFrameworkItem {
  domain: CqcDomain;
  reference: string;
  heading: string;
}

export interface PlatformFramework {
  key: string;
  name: string;
  description: string;
  itemKind: 'STATEMENT' | 'KLOE';
  itemLabel: string;
  items: PlatformFrameworkItem[];
}

export const PLATFORM_QUALITY_STATEMENTS: PlatformFrameworkItem[] = [

  { domain: 'SAFE', reference: 'S1', heading: 'Learning culture' },
  { domain: 'SAFE', reference: 'S2', heading: 'Safe systems, pathways and transitions' },
  { domain: 'SAFE', reference: 'S3', heading: 'Safeguarding' },
  { domain: 'SAFE', reference: 'S4', heading: 'Involving people to manage risks' },
  { domain: 'SAFE', reference: 'S5', heading: 'Safe environments' },
  { domain: 'SAFE', reference: 'S6', heading: 'Safe and effective staffing' },
  { domain: 'SAFE', reference: 'S7', heading: 'Infection prevention and control' },
  { domain: 'SAFE', reference: 'S8', heading: 'Medicines optimisation' },
  { domain: 'EFFECTIVE', reference: 'E1', heading: 'Assessing needs' },
  { domain: 'EFFECTIVE', reference: 'E2', heading: 'Delivering evidence-based care and treatment' },
  { domain: 'EFFECTIVE', reference: 'E3', heading: 'How staff, teams and services work together' },
  { domain: 'EFFECTIVE', reference: 'E4', heading: 'Supporting people to live healthier lives' },
  { domain: 'EFFECTIVE', reference: 'E5', heading: 'Monitoring and improving outcomes' },
  { domain: 'EFFECTIVE', reference: 'E6', heading: 'Consent to care and treatment' },
  { domain: 'CARING', reference: 'C1', heading: 'Kindness, compassion and dignity' },
  { domain: 'CARING', reference: 'C2', heading: 'Treating people as individuals' },
  { domain: 'CARING', reference: 'C3', heading: 'Independence, choice and control' },
  { domain: 'CARING', reference: 'C4', heading: "Responding to people's immediate needs" },
  { domain: 'CARING', reference: 'C5', heading: 'Workforce wellbeing and enablement' },
  { domain: 'RESPONSIVE', reference: 'R1', heading: 'Person-centred care' },
  { domain: 'RESPONSIVE', reference: 'R2', heading: 'Care provision, integration and continuity' },
  { domain: 'RESPONSIVE', reference: 'R3', heading: 'Providing information' },
  { domain: 'RESPONSIVE', reference: 'R4', heading: 'Listening to and involving people' },
  { domain: 'RESPONSIVE', reference: 'R5', heading: 'Equity in access' },
  { domain: 'RESPONSIVE', reference: 'R6', heading: 'Equity in experience and outcomes' },
  { domain: 'RESPONSIVE', reference: 'R7', heading: 'Planning for the future' },
  { domain: 'WELL_LED', reference: 'W1', heading: 'Shared direction and culture' },
  { domain: 'WELL_LED', reference: 'W2', heading: 'Capable, compassionate and inclusive leaders' },
  { domain: 'WELL_LED', reference: 'W3', heading: 'Freedom to speak up' },
  { domain: 'WELL_LED', reference: 'W4', heading: 'Workforce equality, diversity and inclusion' },
  { domain: 'WELL_LED', reference: 'W5', heading: 'Governance, management and sustainability' },
  { domain: 'WELL_LED', reference: 'W6', heading: 'Partnerships and communities' },
  { domain: 'WELL_LED', reference: 'W7', heading: 'Learning, improvement and innovation' },
  { domain: 'WELL_LED', reference: 'W8', heading: 'Environmental sustainability' },
];

export const PLATFORM_KLOES: PlatformFrameworkItem[] = [

  { domain: 'SAFE', reference: 'S1', heading: 'How do systems, processes and practices safeguard people from abuse?' },
  { domain: 'SAFE', reference: 'S2', heading: 'How are risks to people assessed and their safety monitored and managed so they are supported to stay safe and their freedom is respected?' },
  { domain: 'SAFE', reference: 'S3', heading: 'How does the service make sure that there are sufficient numbers of suitable staff to keep people safe and meet their needs?' },
  { domain: 'SAFE', reference: 'S4', heading: 'How does the service ensure that medicines are managed safely?' },
  { domain: 'SAFE', reference: 'S5', heading: 'How well are people protected by the prevention and control of infection?' },
  { domain: 'SAFE', reference: 'S6', heading: 'How does the service ensure that lessons are learned and improvements made when things go wrong?' },
  { domain: 'EFFECTIVE', reference: 'E1', heading: "Are people's care, treatment and support needs assessed and their care delivered in line with evidence-based guidance, standards and best practice?" },
  { domain: 'EFFECTIVE', reference: 'E2', heading: 'How does the service make sure that staff have the skills, knowledge and experience to deliver effective care, support and treatment?' },
  { domain: 'EFFECTIVE', reference: 'E3', heading: 'How are people supported to eat and drink enough to maintain a balanced diet?' },
  { domain: 'EFFECTIVE', reference: 'E4', heading: 'How well do staff, teams and services within and across organisations work together to deliver effective care, support and treatment?' },
  { domain: 'EFFECTIVE', reference: 'E5', heading: 'How are people supported to live healthier lives, have access to healthcare services and receive ongoing healthcare support?' },
  { domain: 'EFFECTIVE', reference: 'E6', heading: 'Is consent to care and treatment always sought in line with legislation and guidance?' },
  { domain: 'EFFECTIVE', reference: 'E7', heading: "How are people's individual needs met by the adaptation, design and decoration of the premises?" },
  { domain: 'CARING', reference: 'C1', heading: 'How does the service ensure that people are treated with kindness, respect and compassion, and that they are given emotional support when needed?' },
  { domain: 'CARING', reference: 'C2', heading: 'How does the service support people to express their views and be actively involved in making decisions about their care, support and treatment as far as possible?' },
  { domain: 'CARING', reference: 'C3', heading: "How are people's privacy, dignity and independence respected and promoted?" },
  { domain: 'RESPONSIVE', reference: 'R1', heading: 'How do people receive personalised care that is responsive to their needs?' },
  { domain: 'RESPONSIVE', reference: 'R2', heading: "How are people's concerns and complaints listened and responded to and used to improve the quality of care?" },
  { domain: 'RESPONSIVE', reference: 'R3', heading: 'How does the service support people at the end of their life?' },
  { domain: 'WELL_LED', reference: 'W1', heading: 'Is there a clear vision and credible strategy to deliver high quality care and support, and promote a positive culture that is person-centred, open, inclusive and empowering?' },
  { domain: 'WELL_LED', reference: 'W2', heading: 'Does the governance framework ensure that responsibilities are clear and that quality performance, risks and regulatory requirements are understood and managed?' },
  { domain: 'WELL_LED', reference: 'W3', heading: 'How are the people who use the service, the public and staff engaged and involved?' },
  { domain: 'WELL_LED', reference: 'W4', heading: 'How does the service continuously learn, improve, innovate and ensure sustainability?' },
  { domain: 'WELL_LED', reference: 'W5', heading: 'How well does the service work in partnership with other agencies?' },
];

export const PLATFORM_FRAMEWORKS: PlatformFramework[] = [
  { key: 'cqc-quality-statements', name: 'CQC single assessment framework', description: 'Quality statements grouped under the five CQC key questions.', itemKind: 'STATEMENT', itemLabel: 'Quality statement', items: PLATFORM_QUALITY_STATEMENTS },
  { key: 'cqc-kloes', name: 'CQC Key Lines of Enquiry', description: 'The key lines of enquiry grouped under the five key questions.', itemKind: 'KLOE', itemLabel: 'KLOE', items: PLATFORM_KLOES },
];

/** The fundamental standards regulations, including 9A and 20A. */
export const PLATFORM_REGULATIONS: Array<{ reference: string; title: string }> = [

  { reference: 'Regulation 9', title: 'Person-centred care' },
  { reference: 'Regulation 9A', title: 'Visiting and accompanying' },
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
  { reference: 'Regulation 20A', title: 'Requirement as to display of performance assessments' },
];
