/**
 * Port for an outside learning system such as BudLearn.
 *
 * Contract for the later integration: `fetchCompletions` returns every completion changed since
 * `since` (or all of them when it is omitted). Each one names the person by work email or employee
 * id, the course by its external code, and carries a stable `externalReference` so a repeat sync
 * updates the same record instead of adding another.
 */
export interface ExternalTrainingCompletion {
  externalReference: string;
  employeeEmail?: string;
  employeeId?: string;
  externalCourseCode: string;
  completedAt: Date;
  expiresAt?: Date | null;
  score?: number | null;
}

export interface TrainingProvider {
  /** False until credentials are set up; the sync then reports that nothing was fetched. */
  readonly configured: boolean;
  fetchCompletions(organisationId: string, since?: Date): Promise<ExternalTrainingCompletion[]>;
}

export const TRAINING_PROVIDER = Symbol('TRAINING_PROVIDER');
