import { matchEscalationRules, planEscalation, severityMeets, type EscalationRuleInput } from './incident-escalation.helper';

const rule = (overrides: Partial<EscalationRuleInput> = {}): EscalationRuleInput => ({
  id: 'rule',
  minimumSeverity: 'HIGH',
  categoryId: null,
  notifyHomeManager: true,
  notifyUserIds: [],
  requireExternalReview: false,
  isActive: true,
  ...overrides,
});

describe('severityMeets', () => {
  it('compares severities in order', () => {
    expect(severityMeets('CRITICAL', 'HIGH')).toBe(true);
    expect(severityMeets('HIGH', 'HIGH')).toBe(true);
    expect(severityMeets('MEDIUM', 'HIGH')).toBe(false);
  });
});

describe('matchEscalationRules', () => {
  it('ignores inactive rules and lower severities', () => {
    const rules = [rule({ id: 'a' }), rule({ id: 'b', isActive: false }), rule({ id: 'c', minimumSeverity: 'CRITICAL' })];
    expect(matchEscalationRules(rules, { severity: 'HIGH', categoryId: 'falls' }).map((entry) => entry.id)).toEqual(['a']);
  });

  it('applies a category rule only to that category', () => {
    const rules = [rule({ id: 'falls-only', categoryId: 'falls' })];
    expect(matchEscalationRules(rules, { severity: 'CRITICAL', categoryId: 'falls' })).toHaveLength(1);
    expect(matchEscalationRules(rules, { severity: 'CRITICAL', categoryId: 'fire' })).toHaveLength(0);
  });
});

describe('planEscalation', () => {
  it('combines every matching rule', () => {
    const plan = planEscalation([rule({ notifyUserIds: ['a'] }), rule({ id: 'two', notifyHomeManager: false, notifyUserIds: ['a', 'b'], requireExternalReview: true })], { severity: 'CRITICAL', categoryId: 'x' });
    expect(plan).toEqual({ escalate: true, notifyHomeManager: true, notifyUserIds: ['a', 'b'], requireExternalReview: true });
  });

  it('still escalates a critical incident when no rule exists', () => {
    expect(planEscalation([], { severity: 'CRITICAL', categoryId: 'x' })).toMatchObject({ escalate: true, notifyHomeManager: true });
  });

  it('does not escalate a minor incident with no matching rule', () => {
    expect(planEscalation([rule()], { severity: 'LOW', categoryId: 'x' }).escalate).toBe(false);
  });
});
