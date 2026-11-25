import type { ImprovementPlanContent, ImprovementPlanGoal, ImprovementPlanStep } from '@growthplug-care/shared-types';
import { PLAN_ACTION_TITLE_LENGTH, PLAN_STEP_DEFAULT_DUE_DAYS } from '../constants/intelligence.constants';
import type { PlanEvidenceInputs } from '../interfaces/intelligence.interfaces';

const MAX_ITEMS = { rootCauses: 8, goals: 8, steps: 15, risks: 8, successMeasures: 8, references: 10 };

const text = (value: unknown, limit: number): string => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, limit) : '');
const list = (value: unknown, limit: number, length: number): string[] =>
  (Array.isArray(value) ? value : []).map((entry) => text(entry, length)).filter(Boolean).slice(0, limit);
const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(new Date(value).getTime());

export interface PlanValidation {
  ok: boolean;
  content: ImprovementPlanContent | null;
  errors: string[];
}

/**
 * Checks and tidies plan content, whether it came from the model or from a person editing.
 * Unknown fields are dropped, lengths are capped and numbers are brought into range.
 */
export function validatePlanContent(raw: unknown): PlanValidation {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') return { ok: false, content: null, errors: ['The plan is empty.'] };
  const value = raw as Record<string, unknown>;
  const objective = text(value['objective'], 600);
  if (!objective) errors.push('The plan needs an objective.');

  const goals: ImprovementPlanGoal[] = (Array.isArray(value['goals']) ? value['goals'] : []).slice(0, MAX_ITEMS.goals).flatMap((entry) => {
    const goal = entry as Record<string, unknown>;
    const title = text(goal?.['title'], 200);
    if (!title) return [];
    const targetDate = text(goal['targetDate'], 10);
    return [{ title, measure: text(goal['measure'], 300), targetDate: isDate(targetDate) ? targetDate : '' }];
  });

  const steps: ImprovementPlanStep[] = (Array.isArray(value['steps']) ? value['steps'] : []).slice(0, MAX_ITEMS.steps).flatMap((entry) => {
    const step = entry as Record<string, unknown>;
    const title = text(step?.['title'], 200);
    if (!title) return [];
    const due = Number(step['dueInDays']);
    const actions = Array.isArray(step['actions'])
      ? (step['actions'] as Array<Record<string, unknown>>).flatMap((action) => (typeof action?.['id'] === 'string' && typeof action['reference'] === 'string' ? [{ id: action['id'], reference: action['reference'], status: text(action['status'], 30) }] : []))
      : undefined;
    return [{
      title,
      ownerSuggestion: text(step['ownerSuggestion'], 80) || 'Care home manager',
      dueInDays: Number.isFinite(due) ? Math.min(365, Math.max(1, Math.round(due))) : PLAN_STEP_DEFAULT_DUE_DAYS,
      linkedReferences: list(step['linkedReferences'], MAX_ITEMS.references, 40),
      ...(actions?.length ? { actions } : {}),
    }];
  });
  if (!steps.length) errors.push('The plan needs at least one step.');

  if (errors.length) return { ok: false, content: null, errors };
  return {
    ok: true,
    errors: [],
    content: {
      objective,
      rootCauses: list(value['rootCauses'], MAX_ITEMS.rootCauses, 300),
      goals,
      steps,
      risks: list(value['risks'], MAX_ITEMS.risks, 300),
      successMeasures: list(value['successMeasures'], MAX_ITEMS.successMeasures, 300),
    },
  };
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;
const addDays = (today: Date, days: number) => new Date(today.getTime() + days * 86_400_000).toISOString().slice(0, 10);

/** The fixed-wording plan used when there is no API key or the model's answer failed validation. */
export function buildTemplatePlan(inputs: PlanEvidenceInputs, today: Date): ImprovementPlanContent {
  const steps: ImprovementPlanStep[] = [];
  const goals: ImprovementPlanGoal[] = [];
  const rootCauses: string[] = [];
  const successMeasures: string[] = [];

  const actions = inputs.overdueActions;
  if (actions && (actions.overdue || actions.total)) {
    rootCauses.push(`${plural(actions.overdue, 'corrective action')} ${actions.overdue === 1 ? 'is' : 'are'} overdue, which suggests owners may lack time or clear deadlines.`);
    steps.push({ title: `Review all ${plural(actions.total, 'open corrective action')} with their owners and agree realistic dates`, ownerSuggestion: 'Care home manager', dueInDays: 7, linkedReferences: actions.references.slice(0, 5) });
    goals.push({ title: 'No corrective actions overdue', measure: 'Overdue corrective actions at zero', targetDate: addDays(today, 60) });
    successMeasures.push('Overdue corrective actions at zero for two consecutive reviews');
  }

  const findings = inputs.recurringFindings ?? [];
  if (findings.length) {
    const top = findings[0];
    rootCauses.push(`"${top.title}" has failed ${plural(top.count, 'time')}${top.homesAffected > 1 ? ` across ${top.homesAffected} homes` : ''}, so the earlier fix may not have addressed the cause.`);
    for (const finding of findings.slice(0, 3)) {
      steps.push({ title: `Find out why "${finding.title}" keeps failing and agree a lasting fix`, ownerSuggestion: 'Quality assurance manager', dueInDays: 21, linkedReferences: [] });
    }
    goals.push({ title: 'Stop repeat audit failures', measure: 'No question failing in two audits in a row', targetDate: addDays(today, 90) });
  }

  const gaps = inputs.complianceGaps;
  if (gaps && gaps.notCompliant + gaps.partiallyCompliant + gaps.notAssessed > 0) {
    rootCauses.push(`${plural(gaps.notCompliant, 'requirement')} not met, ${gaps.partiallyCompliant} partly met and ${gaps.notAssessed} not yet assessed.`);
    steps.push({ title: 'Assess every requirement that has no review on record', ownerSuggestion: 'Compliance manager', dueInDays: 30, linkedReferences: gaps.references.slice(0, 5) });
    if (gaps.topCategories.length) steps.push({ title: `Start with the categories with most gaps: ${gaps.topCategories.map((category) => category.name).join(', ')}`, ownerSuggestion: 'Compliance manager', dueInDays: 14, linkedReferences: [] });
    goals.push({ title: 'Raise the compliance score', measure: 'Fewer requirements that are not met or not assessed than today', targetDate: addDays(today, 90) });
    successMeasures.push('Every applicable requirement has a review on record');
  }

  const incidents = inputs.incidentThemes ?? [];
  if (incidents.length) {
    rootCauses.push(`Most reported incidents are in: ${incidents.map((theme) => `${theme.category} (${theme.count})`).join(', ')}.`);
    steps.push({ title: `Review the incident categories that come up most (${incidents[0].category}) and agree prevention steps with the team`, ownerSuggestion: 'Care home manager', dueInDays: 21, linkedReferences: [] });
    successMeasures.push('A lower number of incidents in the top category than in the last period');
  }

  const complaints = inputs.complaintThemes ?? [];
  if (complaints.length) {
    steps.push({ title: `Look at what lies behind complaints about ${complaints[0].category} and share the learning with staff`, ownerSuggestion: 'Care home manager', dueInDays: 28, linkedReferences: [] });
  }

  for (const insight of (inputs.insights ?? []).slice(0, 3)) {
    steps.push({ title: `Look into this signal: ${insight.title}`.slice(0, PLAN_ACTION_TITLE_LENGTH), ownerSuggestion: 'Care home manager', dueInDays: 14, linkedReferences: [] });
  }

  if (!steps.length) steps.push({ title: 'Review the current position and decide where to focus', ownerSuggestion: 'Care home manager', dueInDays: 14, linkedReferences: [] });
  if (!goals.length) goals.push({ title: 'Agree what better looks like', measure: 'Targets written down and shared with the team', targetDate: addDays(today, 30) });
  if (!successMeasures.length) successMeasures.push('Progress reviewed with management every month');

  return {
    objective: `Bring ${inputs.scopeLabel} back on track by dealing with open actions, repeat findings and compliance gaps.`,
    rootCauses,
    goals,
    steps: steps.slice(0, MAX_ITEMS.steps),
    risks: ['Owners may not have time to complete steps without agreeing priorities first.', 'Steps may be started and not finished unless progress is reviewed regularly.'],
    successMeasures,
  };
}

/** What a corrective action created from a step looks like. */
export function stepToAction(step: ImprovementPlanStep, plan: { reference: string; title: string; objective: string }, today: Date): { title: string; description: string; dueDate: string } {
  return {
    title: step.title.slice(0, PLAN_ACTION_TITLE_LENGTH),
    description: `Part of improvement plan ${plan.reference} (${plan.title}). Suggested owner: ${step.ownerSuggestion}. Objective: ${plan.objective}`.slice(0, 3900),
    dueDate: addDays(today, step.dueInDays),
  };
}

/** Counts of the actions linked from plan steps, for progress display. */
export function planProgress(steps: ImprovementPlanStep[], statuses: Map<string, string>): { stepsWithActions: number; actionsTotal: number; actionsClosed: number } {
  let stepsWithActions = 0;
  let actionsTotal = 0;
  let actionsClosed = 0;
  for (const step of steps) {
    if (!step.actions?.length) continue;
    stepsWithActions++;
    for (const action of step.actions) {
      actionsTotal++;
      const status = statuses.get(action.id) ?? action.status;
      if (['VERIFIED', 'CLOSED'].includes(status)) actionsClosed++;
    }
  }
  return { stepsWithActions, actionsTotal, actionsClosed };
}
