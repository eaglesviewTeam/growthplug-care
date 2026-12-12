import type { LandingFaq, LandingFeature, LandingHome, LandingRole, LandingStep } from '../interfaces/landing.interface';

/**
 * Where "Book a demo" goes. Leave it empty until there is a booking page or an address to send people to;
 * while it is empty the page shows no demo buttons rather than one that goes nowhere.
 */
export const LANDING_DEMO_URL = '';

const PHOTO = (id: string) => `/landing/${id}.jpg`;

export const LANDING_PHOTOS = {
  hero: { src: PHOTO('8088906'), alt: 'A carer standing beside an older man seated by a sunny window, chatting with him' },
  audits: { src: PHOTO('6129243'), alt: 'A nurse in blue scrubs reviewing notes on a clipboard' },
  actions: { src: PHOTO('5790824'), alt: 'A carer embracing an older man as he drinks a cup of tea' },
  oversight: { src: PHOTO('6129496'), alt: 'A smiling care worker in blue scrubs with arms folded' },
  overview: { src: PHOTO('18509794'), alt: 'An older woman in a bright, flower-filled room with a carer beside her' },
  rhythm: { src: PHOTO('6129678'), alt: "A nurse checking an older woman's blood pressure while seated beside her" },
  review: { src: PHOTO('6923486'), alt: "Close-up of a carer's hands gently holding an older person's hands" },
  care: { src: PHOTO('8871427'), alt: 'An older couple sitting close together on a sofa, smiling' },
} as const;

export const LANDING_ROLES: LandingRole[] = [
  { photo: { src: PHOTO('8117425'), alt: 'A smiling woman seated at a desk in a bright office' }, tag: 'Group director', title: 'See every home at once', points: ['Compliance scores across the group', 'Spot the home that needs support', 'Board-ready reports'] },
  { photo: { src: PHOTO('7446778'), alt: 'Two care staff sitting at a table with a resident in a wheelchair' }, tag: 'Home manager', title: 'Run the home with confidence', points: ['Assign reviews to your team', 'Track actions to completion', 'Be ready for any inspection'] },
  { photo: { src: PHOTO('6248741'), alt: 'A smiling carer with short silver hair sitting with a resident' }, tag: 'Carer', title: 'Record care in moments', points: ['Quick checks on a phone', 'Snap evidence as you go', 'Back to residents sooner'] },
];

/** Sample figures for the overview card. They are labelled as samples on the page. */
export const LANDING_HOMES: LandingHome[] = [
  { name: 'Oakfield House', score: 84, tone: 'good' },
  { name: 'Willow Court', score: 72, tone: 'fair' },
  { name: 'Elm Grove', score: 55, tone: 'low' },
];

export const LANDING_STEPS: LandingStep[] = [
  { title: 'Set the standard', text: 'Organise homes and teams, set requirements and assign reviews.' },
  { title: 'Capture the work', text: 'Record a review, add evidence and connect it to the right requirement.' },
  { title: 'Resolve and learn', text: 'Assign actions, review progress and keep a clear record of what changed.' },
];

export const LANDING_BEFORE = ['Audit forms in binders across every home', 'Evidence scattered in emails and phones', 'Actions agreed in meetings, then forgotten', 'A scramble to pull records before an inspection'];
export const LANDING_AFTER = ['Every review in one place, for every home', 'Photos and documents beside each finding', 'Each action has an owner and a due date', 'A PDF report ready whenever you need it'];

export const LANDING_FEATURES: LandingFeature[] = [
  { icon: 'star', title: 'Clear ratings and answers', text: 'Scores, yes or no checks and notes, with questions that only appear when they matter.' },
  { icon: 'paperclip', title: 'Evidence attached', text: 'Photos and documents sit beside the finding they support.' },
  { icon: 'pen', title: 'Signed off', text: 'A signature records who completed and who approved each review.' },
  { icon: 'flag', title: 'Actions raised automatically', text: 'Findings become actions with an owner and a due date.' },
  { icon: 'file', title: 'A report ready to share', text: 'Download a PDF of any completed audit for inspections and meetings.' },
];

export const LANDING_SECURITY: LandingFeature[] = [
  { icon: 'users', title: 'Role-based access', text: 'People see the homes and information that match their role.' },
  { icon: 'pen', title: 'Signed records', text: 'Every review shows who completed it and who approved it.' },
  { icon: 'lock', title: 'Your data, your group', text: 'Records stay organised by home and team inside your organisation.' },
  { icon: 'file', title: 'Inspection-ready history', text: 'A clear record of what was found, what was done and when.' },
];

export const LANDING_FAQS: LandingFaq[] = [
  { question: 'Who is GrowthPlug Care for?', answer: 'Care groups and individual care homes that want standards, reviews, evidence and actions in one place, from group directors to the carers completing checks.' },
  { question: 'Does it work on phones and tablets?', answer: 'Yes. Reviews are designed to be completed on the floor, so staff can record checks and add photo evidence as they go.' },
  { question: 'How do new staff get access?', answer: 'Your organisation administrator invites each person and sets their role, so they only see the homes and information they need.' },
  { question: 'Can we use our own audit questions?', answer: 'You set the requirements and reviews for your homes, including ratings, yes or no checks and follow-up questions that appear only when needed.' },
  { question: 'Can we share audits with inspectors?', answer: 'Any completed audit can be downloaded as a PDF for inspections, meetings and board packs.' },
  { question: 'How long does it take to get started?', answer: 'Most groups start by setting up their homes and teams, then rolling out one review at a time.' },
];
