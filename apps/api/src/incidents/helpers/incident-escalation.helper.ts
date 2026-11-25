import { RISK_LEVELS, type RiskLevel } from '@growthplug-care/shared-types';

export interface EscalationRuleInput {
  id: string;
  minimumSeverity: RiskLevel;
  categoryId: string | null;
  notifyHomeManager: boolean;
  notifyUserIds: string[];
  requireExternalReview: boolean;
  isActive: boolean;
}

/** Used when an incident is critical and no rule has been set up, so a critical event is never silent. */
export const DEFAULT_CRITICAL_RULE: Omit<EscalationRuleInput, 'id'> = {
  minimumSeverity: 'CRITICAL',
  categoryId: null,
  notifyHomeManager: true,
  notifyUserIds: [],
  requireExternalReview: false,
  isActive: true,
};

export function severityMeets(severity: RiskLevel, minimum: RiskLevel): boolean {
  return RISK_LEVELS.indexOf(severity) >= RISK_LEVELS.indexOf(minimum);
}

/** Active rules that cover this severity and, when the rule names a category, this category. */
export function matchEscalationRules<Rule extends EscalationRuleInput>(rules: Rule[], incident: { severity: RiskLevel; categoryId: string }): Rule[] {
  return rules.filter((rule) => rule.isActive && severityMeets(incident.severity, rule.minimumSeverity) && (!rule.categoryId || rule.categoryId === incident.categoryId));
}

export interface EscalationPlan {
  escalate: boolean;
  notifyHomeManager: boolean;
  notifyUserIds: string[];
  requireExternalReview: boolean;
}

/** What to do for an incident: the union of every matching rule, or the default for a critical one. */
export function planEscalation(rules: EscalationRuleInput[], incident: { severity: RiskLevel; categoryId: string }): EscalationPlan {
  const matched: Array<Omit<EscalationRuleInput, 'id'>> = matchEscalationRules(rules, incident);
  if (!matched.length && incident.severity === 'CRITICAL') matched.push(DEFAULT_CRITICAL_RULE);
  return {
    escalate: matched.length > 0,
    notifyHomeManager: matched.some((rule) => rule.notifyHomeManager),
    notifyUserIds: [...new Set(matched.flatMap((rule) => rule.notifyUserIds))],
    requireExternalReview: matched.some((rule) => rule.requireExternalReview),
  };
}
