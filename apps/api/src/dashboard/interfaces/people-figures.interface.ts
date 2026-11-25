/** Training figures for one home, or for everyone in scope. */
export interface TrainingFigures {
  peopleCount: number;
  requiredCount: number;
  inDateCount: number;
  expired: number;
  expiring: number;
  missing: number;
  peopleOutstanding: number;
}

export interface AcknowledgementFigures {
  total: number;
  acknowledged: number;
  outstanding: number;
  overdue: number;
}

export interface PeopleFigures {
  training: { total: TrainingFigures; byHome: Map<string, TrainingFigures> };
  acknowledgements: { total: AcknowledgementFigures; byHome: Map<string, AcknowledgementFigures> };
}
