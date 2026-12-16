import type { ControlEffectiveness } from '@growthplug-care/shared-types';

export interface RiskFormState {
  careHomeId: string;
  title: string;
  category: string;
  description: string;
  ownerId: string;
  likelihood: number;
  impact: number;
  residualLikelihood: number;
  residualImpact: number;
  existingControls: string;
  controlEffectiveness: ControlEffectiveness;
  mitigationPlan: string;
  actionOwnerId: string;
  reviewDate: string;
}

export interface RiskScoringFormState {
  likelihoodLabels: string[];
  impactLabels: string[];
  low: string;
  medium: string;
  high: string;
  reductions: Record<ControlEffectiveness, string>;
}

export type RiskStatusChange = 'MITIGATING' | 'ACCEPTED' | 'CLOSED' | 'OPEN';
