import {
  RISK_STATUSES,
  bandScoreRange,
  residualScoresForCell,
  type RiskBand,
  type RiskScoringModelInput,
} from '@growthplug-care/shared-types';
import { enumFilter, searchFilter } from '../../common/helpers/organisation-scope.helper';
import { REVIEWED_RISK_STATUSES } from '../constants/risk.constants';
import type { ListRisksDto } from '../dto/risk.dto';

/** Turns the register's filters into a where clause, using the scoring model in force today. */
export function riskListFilter(query: ListRisksDto, userId: string, model: RiskScoringModelInput, today: Date) {
  const and: object[] = [];
  if (query.band) {
    const range = bandScoreRange(query.band as RiskBand, model);
    and.push({ residualScore: { gte: range.min, lte: range.max } });
  }
  if (query.cellLikelihood && query.cellImpact) {
    // The inherent grid is exact; a residual score is placed on the grid by lowering the likelihood.
    if (query.basis === 'residual') and.push({ OR: [{ residualLikelihood: query.cellLikelihood, residualImpact: query.cellImpact }, { residualLikelihood: null, impact: query.cellImpact, residualScore: { in: residualScoresForCell(query.cellLikelihood, query.cellImpact, model) } }] });
    else and.push({ likelihood: query.cellLikelihood, impact: query.cellImpact });
  }
  if (query.mine === 'true') and.push({ OR: [{ ownerId: userId }, { actionOwnerId: userId }] });
  if (query.reviewOverdue === 'true') and.push({ status: { in: REVIEWED_RISK_STATUSES as unknown as never[] }, reviewDate: { lt: today } });
  return {
    ...enumFilter(query.status, RISK_STATUSES, 'status'),
    ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
    ...(query.ownerId ? { ownerId: query.ownerId } : {}),
    ...(query.category ? { category: query.category } : {}),
    ...searchFilter(query.search, ['title', 'reference', 'description']),
    ...(and.length ? { AND: and } : {}),
  };
}
