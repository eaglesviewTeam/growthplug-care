export const ASSISTANT_QUESTION_MAX_LENGTH = 1000;
export const ASSISTANT_HISTORY_PAGE_SIZE = 10;

export const ASSISTANT_INTRO = 'Ask a question about your policies, compliance requirements, audit findings or overdue actions. I only use records you are allowed to see.';
export const ASSISTANT_WARNING = 'AI can be wrong. Check the linked records before you act on an answer. I cannot approve records, close incidents or make safeguarding decisions.';
export const ASSISTANT_LOCAL_NOTE = 'The AI model is not switched on for this organisation, so answers come from a simpler search of your records. They will be shorter and less flexible.';
export const ASSISTANT_SINGLE_QUESTION_NOTE = 'Each question is answered on its own. Include the detail I need, such as the home or policy name.';
export const ASSISTANT_COPIED = 'Copied to the clipboard.';
export const ASSISTANT_COPY_FAILED = 'Could not copy. Select the text and copy it by hand.';

/** Short labels for the kinds of record a reference can point to. */
export const ASSISTANT_REFERENCE_LABELS: Record<string, string> = {
  DOCUMENT: 'Document',
  REQUIREMENT: 'Requirement',
  AUDIT: 'Audit',
  ACTION: 'Action',
  REGISTER: 'Register',
};
