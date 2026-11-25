import type { PrismaService } from '@growthplug-care/db';
import { TRAINING_STATUSES, trainingCompliancePercent, type TrainingStatus } from '@growthplug-care/shared-types';
import { dateOnly, enumValue, percentOf } from '../helpers/report-filters.helper';
import { homeLookup, userNames } from '../helpers/report-lookup.helper';
import { loadTrainingRows } from '../helpers/workforce-training.helper';
import type { ReportDefinition } from '../interfaces/report-definition.interface';

export function createPeopleReports(prisma: PrismaService): ReportDefinition[] {
  return [
    {
      key: 'policy-acknowledgement',
      title: 'Policy acknowledgement',
      description: 'For each published policy that staff must acknowledge: how many have, how many have not, and how many are late.',
      group: 'People',
      permission: 'document:view',
      filters: ['regionId', 'careHomeId', 'startDate', 'endDate', 'category', 'ownerId'],
      dateBasis: 'date the version was published',
      statusLabel: null,
      statusOptions: [],
      categoryLabel: 'Document category',
      ownerLabel: 'Document owner',
      columns: [
        { key: 'reference', label: 'Reference', kind: 'text' },
        { key: 'title', label: 'Policy', kind: 'text' },
        { key: 'category', label: 'Category', kind: 'text' },
        { key: 'version', label: 'Version', kind: 'text' },
        { key: 'publishedAt', label: 'Published', kind: 'date' },
        { key: 'owner', label: 'Owner', kind: 'text' },
        { key: 'required', label: 'Required', kind: 'number' },
        { key: 'acknowledged', label: 'Acknowledged', kind: 'number' },
        { key: 'pending', label: 'Outstanding', kind: 'number' },
        { key: 'late', label: 'Late', kind: 'number' },
        { key: 'completion', label: 'Completion', kind: 'percent' },
      ],
      async categories(context) {
        const rows = await prisma.documentCategory.findMany({ where: { organisationId: context.organisationId, isActive: true }, select: { name: true }, orderBy: { name: 'asc' } });
        return rows.map((row) => row.name);
      },
      async run(context, window) {
        const seesEverything = context.user.access.organisation.includes('document:configure') || context.user.access.organisation.includes('document:approve');
        const wholeOrganisation = context.user.access.organisation.includes('document:view');
        const where = {
          organisationId: context.organisationId,
          requiresAcknowledgement: true,
          currentVersionId: { not: null },
          OR: [{ careHomeId: null }, { careHomeId: { in: context.homeIds } }],
          AND: [
            // Restricted and confidential documents only show to their owner and to people who manage documents.
            seesEverything ? {} : { OR: [{ confidentiality: 'GENERAL' as const }, { ownerId: context.user.id }] },
            context.range ? { versions: { some: { status: 'PUBLISHED' as const, publishedAt: context.range } } } : {},
          ],
          ...(context.filters.category ? { category: { name: context.filters.category } } : {}),
          ...(context.filters.ownerId ? { ownerId: context.filters.ownerId } : {}),
        };
        const [documents, total] = await Promise.all([
          prisma.document.findMany({ where, include: { category: { select: { name: true } }, versions: { where: { status: 'PUBLISHED' }, orderBy: { versionNumber: 'desc' }, take: 1, select: { id: true, versionLabel: true, publishedAt: true } } }, orderBy: [{ reference: 'asc' }], skip: window.skip, take: window.take }),
          prisma.document.count({ where }),
        ]);
        const versionIds = documents.map((document) => document.currentVersionId).filter((id): id is string => !!id);
        const homeScope = { OR: [{ careHomeId: { in: context.homeIds } }, ...(wholeOrganisation ? [{ careHomeId: null }] : [])] };
        const [grouped, late] = versionIds.length
          ? await Promise.all([
              prisma.documentAcknowledgement.groupBy({ by: ['versionId', 'status'], where: { organisationId: context.organisationId, versionId: { in: versionIds }, ...homeScope }, _count: { _all: true } }),
              prisma.documentAcknowledgement.groupBy({ by: ['versionId'], where: { organisationId: context.organisationId, versionId: { in: versionIds }, status: 'PENDING', dueDate: { lt: context.today }, ...homeScope }, _count: { _all: true } }),
            ])
          : [[], []];
        const owners = await userNames(prisma, context.organisationId, documents.map((document) => document.ownerId));
        const counts = new Map<string, Record<string, number>>();
        for (const entry of grouped) counts.set(entry.versionId, { ...(counts.get(entry.versionId) ?? {}), [entry.status]: entry._count._all });
        const lateByVersion = new Map(late.map((entry) => [entry.versionId, entry._count._all]));
        let required = 0;
        let acknowledged = 0;
        let lateTotal = 0;
        const rows = documents.map((document) => {
          const version = document.versions[0];
          const tally = counts.get(document.currentVersionId as string) ?? {};
          const mustAcknowledge = (tally['PENDING'] ?? 0) + (tally['ACKNOWLEDGED'] ?? 0);
          const done = tally['ACKNOWLEDGED'] ?? 0;
          const overdue = lateByVersion.get(document.currentVersionId as string) ?? 0;
          required += mustAcknowledge;
          acknowledged += done;
          lateTotal += overdue;
          return {
            reference: document.reference,
            title: document.title,
            category: document.category.name,
            version: version?.versionLabel ?? null,
            publishedAt: dateOnly(version?.publishedAt),
            owner: owners.get(document.ownerId) ?? null,
            required: mustAcknowledge,
            acknowledged: done,
            pending: mustAcknowledge - done,
            late: overdue,
            completion: mustAcknowledge ? percentOf(done, mustAcknowledge) : null,
          };
        });
        return {
          total,
          rows,
          summary: [
            { label: 'Policies', value: total },
            { label: 'Acknowledgements required (this page)', value: required },
            { label: 'Completed', value: acknowledged },
            { label: 'Completion', value: required ? `${percentOf(acknowledged, required)}%` : '—' },
            { label: 'Late', value: lateTotal },
          ],
          note: 'Counts cover people in the homes you can see. The summary figures cover the rows on this page.',
        };
      },
    },
    {
      key: 'workforce-training',
      title: 'Workforce training compliance',
      description: 'Each mandatory course that applies to each member of staff, and whether it is in date, expiring, expired or missing.',
      group: 'People',
      permission: 'workforce:view',
      filters: ['regionId', 'careHomeId', 'startDate', 'endDate', 'category', 'status', 'ownerId'],
      dateBasis: 'training expiry date',
      statusLabel: 'Training status',
      statusOptions: [...TRAINING_STATUSES],
      categoryLabel: 'Course category',
      ownerLabel: 'Line manager',
      columns: [
        { key: 'employeeId', label: 'Employee ID', kind: 'text' },
        { key: 'name', label: 'Name', kind: 'text' },
        { key: 'jobTitle', label: 'Job title', kind: 'text' },
        { key: 'careHome', label: 'Care home', kind: 'text' },
        { key: 'manager', label: 'Line manager', kind: 'text' },
        { key: 'course', label: 'Course', kind: 'text' },
        { key: 'status', label: 'Status', kind: 'text' },
        { key: 'completedAt', label: 'Completed', kind: 'date' },
        { key: 'expiresAt', label: 'Expires', kind: 'date' },
      ],
      async categories(context) {
        const rows = await prisma.trainingCourse.findMany({ where: { organisationId: context.organisationId, isActive: true, category: { not: null } }, select: { category: true }, distinct: ['category'], orderBy: { category: 'asc' } });
        return rows.map((row) => row.category as string);
      },
      async run(context, window) {
        const status = enumValue(context.filters.status, TRAINING_STATUSES, 'Training status');
        const all = await loadTrainingRows(prisma, context, { managerId: context.filters.ownerId, category: context.filters.category });
        const inRange = context.range
          ? all.filter((row) => row.expiresAt && (!context.range?.gte || row.expiresAt >= context.range.gte) && (!context.range?.lt || row.expiresAt < context.range.lt))
          : all;
        const filtered = status ? inRange.filter((row) => row.status === status) : inRange;
        filtered.sort((left, right) => left.name.localeCompare(right.name) || left.courseName.localeCompare(right.courseName));
        const page = filtered.slice(window.skip, window.skip + window.take);
        const managers = await userNames(prisma, context.organisationId, page.map((row) => row.managerId));
        const homes = homeLookup(context);
        const tally = (value: TrainingStatus) => inRange.filter((row) => row.status === value).length;
        return {
          total: filtered.length,
          rows: page.map((row) => ({
            employeeId: row.employeeId,
            name: row.name,
            jobTitle: row.jobTitle,
            careHome: homes.get(row.careHomeId)?.name ?? null,
            manager: row.managerId ? managers.get(row.managerId) ?? null : null,
            course: row.courseName,
            status: row.status,
            completedAt: dateOnly(row.completedAt),
            expiresAt: dateOnly(row.expiresAt),
          })),
          summary: [
            { label: 'Staff covered', value: new Set(inRange.map((row) => row.userId)).size },
            { label: 'Training compliance', value: `${trainingCompliancePercent(inRange.map((row) => row.status))}%` },
            { label: 'Expiring soon', value: tally('EXPIRING') },
            { label: 'Expired', value: tally('EXPIRED') },
            { label: 'Missing', value: tally('MISSING') },
          ],
          note: 'Compliance counts courses that are in date or expiring as compliant.',
        };
      },
    },
  ];
}
