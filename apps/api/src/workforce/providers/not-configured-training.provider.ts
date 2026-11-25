import { Injectable } from '@nestjs/common';
import type { ExternalTrainingCompletion, TrainingProvider } from '../interfaces/training-provider.interface';

/** Stands in until the BudLearn integration is built: reports that it is not configured and returns nothing. */
@Injectable()
export class NotConfiguredTrainingProvider implements TrainingProvider {
  readonly configured = false;

  async fetchCompletions(): Promise<ExternalTrainingCompletion[]> {
    return [];
  }
}
