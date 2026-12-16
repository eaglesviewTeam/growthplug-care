import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import {
  residualGridPosition,
  riskBandFor,
  type RequestUser,
  type RiskBasis,
  type RiskHeatMap,
  type RiskHeatMapCell,
} from '@growthplug-care/shared-types';
import type { HeatMapQueryDto } from './dto/risk.dto';
import { RiskScoringModelService } from './risk-scoring-model.service';
import { RisksService } from './risks.service';

/** The likelihood x impact grid of how many risks sit in each cell. */
@Injectable()
export class RiskHeatMapService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly risks: RisksService,
    private readonly scoringModel: RiskScoringModelService,
  ) {}

  async build(user: RequestUser, query: HeatMapQueryDto): Promise<RiskHeatMap> {
    const basis: RiskBasis = query.basis === 'residual' ? 'residual' : 'inherent';
    const model = await this.scoringModel.current(user.organisationId);
    const rows = await this.prisma.risk.findMany({
      where: {
        ...this.risks.visibleTo(user),
        ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
        ...(query.category ? { category: query.category } : {}),
        ...(query.status ? { status: query.status as never } : { status: { not: 'CLOSED' as never } }),
      },
      select: { likelihood: true, impact: true, residualScore: true, residualLikelihood: true, residualImpact: true },
    });
    const counts = new Map<string, number>();
    for (const row of rows) {
      // A risk with an after-controls rating sits exactly where it was rated; older ones are placed by their score.
      const position = basis === 'residual'
        ? row.residualLikelihood && row.residualImpact ? { likelihood: row.residualLikelihood, impact: row.residualImpact } : residualGridPosition(row.impact, row.residualScore, model)
        : { likelihood: row.likelihood, impact: row.impact };
      // A risk saved under a larger matrix is shown in the nearest cell of the current one.
      const key = `${Math.min(position.likelihood, model.likelihoodLabels.length)}:${Math.min(position.impact, model.impactLabels.length)}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const cells: RiskHeatMapCell[] = [];
    for (let likelihood = model.likelihoodLabels.length; likelihood >= 1; likelihood--) {
      for (let impact = 1; impact <= model.impactLabels.length; impact++) {
        const score = likelihood * impact;
        cells.push({ likelihood, impact, score, band: riskBandFor(score, model.bandThresholds), count: counts.get(`${likelihood}:${impact}`) ?? 0 });
      }
    }
    return { basis, likelihoodLabels: model.likelihoodLabels, impactLabels: model.impactLabels, cells, total: rows.length };
  }
}
