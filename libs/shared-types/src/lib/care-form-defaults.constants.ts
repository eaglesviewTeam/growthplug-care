import type { CareFormDefault } from './care-form.types';

const HELP_LEVELS = ['Independent', 'Needs prompting', 'Needs one carer', 'Needs two carers'];

/** GrowthPlug's starting forms. Each organisation gets its own copy and may change everything in it. */
export const DEFAULT_CARE_FORMS: CareFormDefault[] = [
  {
    key: 'pre-admission',
    name: 'Pre-admission assessment',
    category: 'Admission',
    stage: 'PRE_ADMISSION',
    applicability: 'EVERY_RESIDENT',
    definition: {
      sections: [
        {
          id: 'pre-admission-1',
          title: 'Enquiry',
          questions: [
            { id: 'reason', label: 'Why is care being sought?', type: 'LONG_TEXT', required: true },
            { id: 'current-setting', label: 'Where does the person live now?', type: 'SINGLE_CHOICE', required: true, options: ['Own home', 'Hospital', 'Another care home', 'With family'] },
            { id: 'urgency', label: 'How soon is a place needed?', type: 'SINGLE_CHOICE', required: false, options: ['Immediately', 'Within a month', 'No set date'] },
          ],
        },
        {
          id: 'pre-admission-2',
          title: 'Care needs at a glance',
          questions: [
            { id: 'main-needs', label: 'Main care needs', type: 'LONG_TEXT', required: true },
            { id: 'risks', label: 'Known risks to the person or others', type: 'LONG_TEXT', required: false },
            { id: 'can-meet', label: 'Can the home meet these needs?', type: 'YES_NO', required: true },
            { id: 'cannot-reason', label: 'What could not be met?', type: 'LONG_TEXT', required: true, showWhen: { questionId: 'can-meet', equals: 'No' } },
          ],
        },
      ],
    },
  },
  {
    key: 'initial-admission',
    name: 'Initial admission assessment',
    category: 'Admission',
    stage: 'ADMISSION',
    applicability: 'EVERY_RESIDENT',
    definition: {
      sections: [
        {
          id: 'initial-admission-1',
          title: 'Arrival',
          questions: [
            { id: 'arrived', label: 'Date of arrival', type: 'DATE', required: true },
            { id: 'condition', label: 'General condition on arrival', type: 'LONG_TEXT', required: true },
            { id: 'skin', label: 'Any skin damage or bruising?', type: 'YES_NO', required: true },
            { id: 'skin-detail', label: 'Describe it and where it is', type: 'LONG_TEXT', required: true, showWhen: { questionId: 'skin', equals: 'Yes' } },
            { id: 'belongings', label: 'Belongings and valuables recorded', type: 'YES_NO', required: false },
          ],
        },
        {
          id: 'initial-admission-2',
          title: 'Immediate needs',
          questions: [
            { id: 'immediate', label: 'What must staff do in the first 24 hours?', type: 'LONG_TEXT', required: true },
            { id: 'consent', label: 'Consent to care obtained', type: 'SINGLE_CHOICE', required: true, options: ['From the resident', 'From a representative', 'Best interests decision', 'Not yet'] },
          ],
        },
      ],
    },
  },
  {
    key: 'about-me',
    name: 'About me',
    category: 'Personal information',
    stage: 'PERSONAL_INFORMATION',
    applicability: 'EVERY_RESIDENT',
    definition: {
      sections: [
        {
          id: 'about-me-1',
          title: 'Who I am',
          questions: [
            { id: 'preferred-name', label: 'What I like to be called', type: 'SHORT_TEXT', required: true },
            { id: 'life-story', label: 'My life, work and family', type: 'LONG_TEXT', required: false },
            { id: 'language', label: 'Preferred language', type: 'SHORT_TEXT', required: false },
          ],
        },
        {
          id: 'about-me-2',
          title: 'What matters to me',
          questions: [
            { id: 'likes', label: 'Things I enjoy', type: 'LONG_TEXT', required: false },
            { id: 'dislikes', label: 'Things that upset me', type: 'LONG_TEXT', required: false },
            { id: 'routine', label: 'My usual daily routine', type: 'LONG_TEXT', required: false },
            { id: 'diet', label: 'Food and drink preferences', type: 'LONG_TEXT', required: false },
          ],
        },
      ],
    },
  },
  {
    key: 'medical-history',
    name: 'Medical history and diagnosis',
    category: 'Health',
    stage: 'MEDICAL_HISTORY',
    applicability: 'EVERY_RESIDENT',
    definition: {
      sections: [
        {
          id: 'medical-history-1',
          title: 'History',
          questions: [
            { id: 'conditions', label: 'Long-term conditions and past illnesses', type: 'LONG_TEXT', required: true },
            { id: 'admissions', label: 'Hospital admissions in the last year', type: 'LONG_TEXT', required: false },
            { id: 'infection', label: 'Any current infection risk?', type: 'YES_NO', required: true },
            { id: 'infection-detail', label: 'Details and precautions', type: 'LONG_TEXT', required: true, showWhen: { questionId: 'infection', equals: 'Yes' } },
          ],
        },
      ],
    },
  },
  {
    key: 'medication-information',
    name: 'Medication information',
    category: 'Health',
    stage: 'MEDICATION',
    applicability: 'EVERY_RESIDENT',
    definition: {
      sections: [
        {
          id: 'medication-information-1',
          title: 'Medicines',
          questions: [
            { id: 'takes', label: 'Does the person take any medication?', type: 'YES_NO', required: true },
            { id: 'support', label: 'Support needed to take it', type: 'SINGLE_CHOICE', required: true, options: ['Self-administers', 'Needs prompting', 'Staff administer'], showWhen: { questionId: 'takes', equals: 'Yes' } },
            { id: 'swallow', label: 'Any difficulty swallowing tablets?', type: 'YES_NO', required: false, showWhen: { questionId: 'takes', equals: 'Yes' } },
            { id: 'covert', label: 'Covert administration agreed?', type: 'YES_NO', required: false, showWhen: { questionId: 'takes', equals: 'Yes' } },
          ],
        },
      ],
    },
  },
  {
    key: 'personal-care',
    name: 'Personal care and hygiene',
    category: 'Personal care',
    stage: 'ASSESSMENT',
    applicability: 'EVERY_RESIDENT',
    definition: {
      sections: [
        {
          id: 'personal-care-1',
          title: 'Washing and dressing',
          questions: [
            { id: 'washing', label: 'Washing and bathing', type: 'SINGLE_CHOICE', required: true, options: HELP_LEVELS },
            { id: 'dressing', label: 'Dressing', type: 'SINGLE_CHOICE', required: true, options: HELP_LEVELS },
            { id: 'bathing-preference', label: 'Bath, shower or bed wash?', type: 'SINGLE_CHOICE', required: false, options: ['Bath', 'Shower', 'Bed wash'] },
          ],
        },
        {
          id: 'personal-care-2',
          title: 'Mouth and grooming',
          questions: [
            { id: 'oral', label: 'Brushing teeth or dentures', type: 'SINGLE_CHOICE', required: true, options: HELP_LEVELS },
            { id: 'dentures', label: 'Wears dentures?', type: 'YES_NO', required: false },
            { id: 'grooming', label: 'Hair, nails and shaving preferences', type: 'LONG_TEXT', required: false },
          ],
        },
      ],
    },
  },
  {
    key: 'mobility-aids',
    name: 'Mobility and mobility aids',
    category: 'Mobility',
    stage: 'ASSESSMENT',
    applicability: 'WHEN_SELECTED',
    definition: {
      sections: [
        {
          id: 'mobility-aids-1',
          title: 'Mobility aids',
          questions: [
            { id: 'uses-aid', label: 'Does the person use a mobility aid?', type: 'YES_NO', required: true },
            { id: 'aids', label: 'Which aids?', type: 'MULTIPLE_CHOICE', required: true, options: ['Walking stick', 'Walking frame', 'Wheelchair', 'Stand aid', 'Hoist'], showWhen: { questionId: 'uses-aid', equals: 'Yes' } },
            { id: 'transfers', label: 'Help needed to transfer', type: 'SINGLE_CHOICE', required: true, options: HELP_LEVELS },
            { id: 'falls', label: 'Falls in the last six months', type: 'NUMBER', required: true },
            { id: 'stairs', label: 'Can the person manage stairs?', type: 'YES_NO', required: false },
          ],
        },
      ],
    },
  },
  {
    key: 'bladder-bowel',
    name: 'Bladder and bowel management',
    category: 'Continence',
    stage: 'ASSESSMENT',
    applicability: 'WHEN_SELECTED',
    definition: {
      sections: [
        {
          id: 'bladder-bowel-1',
          title: 'Bladder',
          questions: [
            { id: 'bladder', label: 'Bladder control', type: 'SINGLE_CHOICE', required: true, options: ['Continent', 'Occasional accidents', 'Incontinent', 'Catheter'] },
            { id: 'products', label: 'Continence products used', type: 'SHORT_TEXT', required: false },
          ],
        },
        {
          id: 'bladder-bowel-2',
          title: 'Bowel',
          questions: [
            { id: 'bowel', label: 'Bowel control', type: 'SINGLE_CHOICE', required: true, options: ['Continent', 'Occasional accidents', 'Incontinent', 'Stoma'] },
            { id: 'pattern', label: 'Usual bowel pattern', type: 'SHORT_TEXT', required: false },
            { id: 'toileting', label: 'Help needed to use the toilet', type: 'SINGLE_CHOICE', required: true, options: HELP_LEVELS },
          ],
        },
      ],
    },
  },
];
