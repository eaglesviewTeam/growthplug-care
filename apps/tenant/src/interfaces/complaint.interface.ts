export type ComplaintStepMode = 'acknowledge' | 'assign' | 'investigate' | 'respond' | 'resolve' | 'close' | 'reopen' | 'communication';

/** Everything the step dialogs can ask for; each step uses the fields it needs. */
export interface ComplaintStepForm {
  text: string;
  secondText: string;
  channel: string;
  direction: string;
  when: string;
  handlerId: string;
  outcome: string;
}
