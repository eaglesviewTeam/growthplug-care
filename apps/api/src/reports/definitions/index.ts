import type { PrismaService } from '@growthplug-care/db';
import type { ReportKey } from '@growthplug-care/shared-types';
import type { ReportDefinition } from '../interfaces/report-definition.interface';
import { createActionReports } from './action.reports';
import { createAuditReports } from './audit.reports';
import { createComplaintReports } from './complaint.reports';
import { createComplianceReports } from './compliance.reports';
import { createGroupReports } from './group.reports';
import { createIncidentReports } from './incident.reports';
import { createPeopleReports } from './people.reports';
import { createRiskReports } from './risk.reports';
import { createRotaReports } from './rota.reports';
import { createTimesheetReports } from './timesheet.reports';

/** Every report, in the order the catalogue shows them. */
export function createReportRegistry(prisma: PrismaService): Map<ReportKey, ReportDefinition> {
  const definitions = [
    ...createComplianceReports(prisma),
    ...createAuditReports(prisma),
    ...createActionReports(prisma),
    ...createIncidentReports(prisma),
    ...createRiskReports(prisma),
    ...createComplaintReports(prisma),
    ...createPeopleReports(prisma),
    ...createRotaReports(prisma),
    ...createTimesheetReports(prisma),
    ...createGroupReports(prisma),
  ];
  return new Map(definitions.map((definition) => [definition.key, definition]));
}
