import { Injectable } from '@nestjs/common';
import type { IntelligenceCapabilities, IntelligenceStats, RequestUser } from '@growthplug-care/shared-types';
import { IntelligenceAiService } from './ai/intelligence-ai.service';
import { DAILY_REPORT_CAP } from './constants/intelligence.constants';
import { EvidenceClassificationService } from './evidence-classification.service';
import { ImprovementPlansService } from './improvement-plans.service';
import { ManagementReportsService } from './management-reports.service';
import { RegulatoryService } from './regulatory.service';

@Injectable()
export class IntelligenceService {
  constructor(
    private readonly evidence: EvidenceClassificationService,
    private readonly regulatory: RegulatoryService,
    private readonly plans: ImprovementPlansService,
    private readonly reports: ManagementReportsService,
    private readonly ai: IntelligenceAiService,
  ) {}

  /** Counts for the dashboards: only what the person can act on, so a missing permission gives zero. */
  async stats(user: RequestUser, _homeIds: string[]): Promise<IntelligenceStats> {
    const [evidenceSuggestions, regulatoryUpdatesNew, plansInProgress] = await Promise.all([
      this.evidence.pendingCount(user),
      this.regulatory.newCount(user),
      this.plans.inProgressCount(user),
    ]);
    return { evidenceSuggestions, regulatoryUpdatesNew, plansInProgress };
  }

  async capabilities(user: RequestUser): Promise<IntelligenceCapabilities> {
    return { provider: this.ai.enabled ? 'anthropic' : 'rules', dailyReportLimit: DAILY_REPORT_CAP, remainingReportsToday: await this.reports.remainingToday(user) };
  }
}
