import { CARE_FORM_STAGES, CARE_FORM_STAGE_LABELS } from './care-form.types';
import type { CareJourneyStep, CareJourneyStepState, ResidentFormState } from './care-journey.types';

/** Where one stage stands, judged only on the forms that apply to this resident. */
export function stageState(forms: ResidentFormState[]): CareJourneyStepState {
  const needed = forms.filter((form) => form.applies);
  if (!needed.length) return 'NOT_NEEDED';
  if (needed.some((form) => form.latest?.status === 'PENDING')) return 'WAITING';
  if (needed.every((form) => form.approved)) return 'DONE';
  return needed.some((form) => form.latest) ? 'IN_PROGRESS' : 'NOT_STARTED';
}

export function journeySteps(forms: ResidentFormState[], plans: { inUse: number; drafts: number }, activities: number): CareJourneyStep[] {
  const stages: CareJourneyStep[] = CARE_FORM_STAGES.map((stage) => {
    const here = forms.filter((form) => form.stage === stage && form.applies);
    const done = here.filter((form) => form.approved).length;
    return { key: stage, label: CARE_FORM_STAGE_LABELS[stage], state: stageState(here), detail: here.length ? `${done} of ${here.length} forms approved` : 'No forms apply' };
  });
  return [
    ...stages,
    { key: 'CARE_PLAN', label: 'Personalised care plan', state: plans.inUse ? 'DONE' : plans.drafts ? 'IN_PROGRESS' : 'NOT_STARTED', detail: `${plans.inUse} in use, ${plans.drafts} in draft` },
    { key: 'DAILY_CARE', label: 'Daily care and monitoring', state: activities ? 'DONE' : 'NOT_STARTED', detail: activities ? `${activities} daily activities` : 'No daily activities yet' },
  ];
}
