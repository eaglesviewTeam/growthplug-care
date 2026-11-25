import type { ImprovementPlanStep } from '@growthplug-care/shared-types';
import { buildTemplatePlan, planProgress, stepToAction, validatePlanContent } from './improvement-plan.helper';

const today = new Date('2026-03-01T00:00:00Z');

describe('validatePlanContent', () => {
  const good = {
    objective: 'Reduce repeat failures',
    rootCauses: ['Handover is unclear'],
    goals: [{ title: 'No repeats', measure: 'Zero', targetDate: '2026-06-01' }],
    steps: [{ title: 'Agree a new handover sheet', ownerSuggestion: 'Deputy manager', dueInDays: 10, linkedReferences: ['ACT-2026-0001'] }],
    risks: ['Staff turnover'],
    successMeasures: ['Two clean audits'],
  };

  it('accepts a well-formed plan', () => {
    const result = validatePlanContent(good);
    expect(result.ok).toBe(true);
    expect(result.content?.steps[0].dueInDays).toBe(10);
  });

  it('requires an objective and at least one step', () => {
    expect(validatePlanContent({ ...good, objective: '' }).errors).toContain('The plan needs an objective.');
    expect(validatePlanContent({ ...good, steps: [] }).errors).toContain('The plan needs at least one step.');
    expect(validatePlanContent(null).ok).toBe(false);
  });

  it('brings numbers and dates into range and drops unknown fields', () => {
    const result = validatePlanContent({ ...good, goals: [{ title: 'G', measure: 'M', targetDate: 'soon' }], steps: [{ title: 'S', dueInDays: 9999, extra: 'x' }, { title: '' }] });
    expect(result.content?.goals[0].targetDate).toBe('');
    expect(result.content?.steps).toHaveLength(1);
    expect(result.content?.steps[0].dueInDays).toBe(365);
    expect(result.content?.steps[0].ownerSuggestion).toBe('Care home manager');
    expect(result.content?.steps[0]).not.toHaveProperty('extra');
  });

  it('keeps linked action records on steps so progress survives an edit', () => {
    const result = validatePlanContent({ ...good, steps: [{ title: 'S', dueInDays: 5, actions: [{ id: 'a1', reference: 'ACT-1', status: 'OPEN' }, { bad: true }] }] });
    expect(result.content?.steps[0].actions).toEqual([{ id: 'a1', reference: 'ACT-1', status: 'OPEN' }]);
  });
});

describe('buildTemplatePlan', () => {
  it('builds steps from the figures it was given and passes its own validation', () => {
    const plan = buildTemplatePlan({
      scopeLabel: 'Oakfield House',
      overdueActions: { total: 6, overdue: 3, highPriority: 1, references: ['ACT-2026-0001'] },
      recurringFindings: [{ title: 'Fridge temperatures recorded', count: 3, homesAffected: 2 }],
      complianceGaps: { notCompliant: 2, partiallyCompliant: 1, notAssessed: 4, topCategories: [{ name: 'Medication', count: 3 }], references: [] },
      incidentThemes: [{ category: 'Falls', count: 5 }],
    }, today);
    expect(plan.objective).toContain('Oakfield House');
    expect(plan.steps.length).toBeGreaterThanOrEqual(5);
    expect(plan.rootCauses.join(' ')).toContain('3 corrective actions are overdue');
    expect(plan.goals.every((goal) => goal.targetDate > '2026-03-01')).toBe(true);
    expect(validatePlanContent(plan).ok).toBe(true);
  });

  it('still gives a usable plan when there are no figures', () => {
    const plan = buildTemplatePlan({ scopeLabel: 'the group' }, today);
    expect(plan.steps).toHaveLength(1);
    expect(validatePlanContent(plan).ok).toBe(true);
  });
});

describe('steps to actions and progress', () => {
  const step: ImprovementPlanStep = { title: 'Fix the handover', ownerSuggestion: 'Deputy manager', dueInDays: 10, linkedReferences: [] };

  it('links the action back to the plan and dates it from today', () => {
    const action = stepToAction(step, { reference: 'IMP-2026-0001', title: 'Plan', objective: 'Objective' }, today);
    expect(action.description).toContain('IMP-2026-0001');
    expect(action.dueDate).toBe('2026-03-11');
  });

  it('counts closed actions from their current status', () => {
    const steps: ImprovementPlanStep[] = [
      { ...step, actions: [{ id: 'a1', reference: 'ACT-1', status: 'OPEN' }, { id: 'a2', reference: 'ACT-2', status: 'OPEN' }] },
      step,
    ];
    expect(planProgress(steps, new Map([['a1', 'CLOSED']]))).toEqual({ stepsWithActions: 1, actionsTotal: 2, actionsClosed: 1 });
  });
});
