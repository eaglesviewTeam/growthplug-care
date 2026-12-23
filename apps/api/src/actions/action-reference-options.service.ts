import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { ActionReferenceOption, ActionReferenceSourceType, RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { ACTION_REFERENCE_OPTIONS_LIMIT } from './constants/action.constants';

const dateOf = (value: Date) => value.toISOString().slice(0, 10);

/** The reports, mock inspections and audits a care home already holds, offered when someone raises an action about one. */
@Injectable()
export class ActionReferenceOptionsService {
  constructor(private readonly prisma: PrismaService, private readonly access: AccessService) {}

  async list(user: RequestUser, careHomeId: string, sourceType: ActionReferenceSourceType): Promise<ActionReferenceOption[]> {
    if (sourceType === 'INSPECTION') {
      this.access.assertHome(user, 'compliance:view', careHomeId);
      const rows = await this.prisma.inspectionOutcome.findMany({ where: scopeToOrganisation(user.organisationId, { careHomeId, archivedAt: null }), orderBy: { inspectedAt: 'desc' }, take: ACTION_REFERENCE_OPTIONS_LIMIT, select: { id: true, reference: true, inspectorBody: true, inspectedAt: true } });
      return rows.map((row) => ({ id: row.id, reference: row.reference, label: `${row.reference} · ${row.inspectorBody} inspection, ${dateOf(row.inspectedAt)}` }));
    }
    if (sourceType === 'CQC_ASSESSMENT') {
      this.access.assertHome(user, 'compliance:view', careHomeId);
      const rows = await this.prisma.cqcAssessment.findMany({ where: scopeToOrganisation(user.organisationId, { careHomeId }), orderBy: { periodEnd: 'desc' }, take: ACTION_REFERENCE_OPTIONS_LIMIT, select: { id: true, reference: true, name: true } });
      return rows.map((row) => ({ id: row.id, reference: row.reference, label: `${row.reference} · ${row.name}` }));
    }
    // An audit's actions come from its findings, so a hand-raised action keeps the audit's reference only.
    this.access.assertHome(user, 'audit:view', careHomeId);
    const audits = await this.prisma.audit.findMany({ where: scopeToOrganisation(user.organisationId, { careHomeId }), orderBy: { scheduledDate: 'desc' }, take: ACTION_REFERENCE_OPTIONS_LIMIT, select: { reference: true, title: true } });
    return audits.map((audit) => ({ id: null, reference: audit.reference, label: `${audit.reference} · ${audit.title}` }));
  }
}
