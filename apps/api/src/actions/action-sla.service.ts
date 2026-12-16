import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { RISK_LEVELS, type ActionSlaView, type RequestUser, type RiskLevel } from '@growthplug-care/shared-types';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import { AuditService } from '../audit/audit.service';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { DEFAULT_SLA_DAYS_BY_LEVEL } from './constants/action.constants';
import type { SaveActionSlaDto } from './dto/action-sla.dto';

/** The days an organisation gives to close an action, by risk level. Anything not set uses the defaults. */
@Injectable()
export class ActionSlaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async days(organisationId: string): Promise<Record<RiskLevel, number>> {
    const rows = await this.prisma.actionSlaRule.findMany({ where: { organisationId } });
    const days = { ...DEFAULT_SLA_DAYS_BY_LEVEL };
    for (const row of rows) days[row.riskLevel as RiskLevel] = row.days;
    return days;
  }

  async view(organisationId: string): Promise<ActionSlaView> {
    const rules = await this.days(organisationId);
    return { rules: RISK_LEVELS.map((riskLevel) => ({ riskLevel, days: rules[riskLevel], isDefault: rules[riskLevel] === DEFAULT_SLA_DAYS_BY_LEVEL[riskLevel] })) };
  }

  async save(user: RequestUser, dto: SaveActionSlaDto): Promise<ActionSlaView> {
    for (const rule of dto.rules) {
      await this.prisma.actionSlaRule.upsert({
        where: { organisationId_riskLevel: { organisationId: user.organisationId, riskLevel: rule.riskLevel as never } },
        create: { organisationId: user.organisationId, riskLevel: rule.riskLevel as never, days: rule.days, updatedBy: CreatorHelper.resolve(user) },
        update: { days: rule.days, updatedBy: CreatorHelper.resolve(user) },
      });
    }
    await this.audit.record(user, { action: 'action.sla.saved', entityType: 'ActionSlaRule', metadata: { rules: dto.rules } });
    return this.view(user.organisationId);
  }

  /** The due date for an action raised today at this level. */
  async dueDateFor(organisationId: string, level: RiskLevel): Promise<Date> {
    const days = (await this.days(organisationId))[level];
    const due = startOfUtcDay();
    due.setUTCDate(due.getUTCDate() + days);
    return due;
  }
}
