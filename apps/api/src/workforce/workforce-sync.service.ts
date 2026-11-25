import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { RequestUser, TrainingSyncResult } from '@growthplug-care/shared-types';
import { AuditService } from '../audit/audit.service';
import { expiryFor } from '@growthplug-care/shared-types';
import { TRAINING_PROVIDER, type TrainingProvider } from './interfaces/training-provider.interface';

/** Pulls completions from the outside learning system and upserts them, matched on the provider's own reference. */
@Injectable()
export class WorkforceSyncService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(TRAINING_PROVIDER) private readonly provider: TrainingProvider,
  ) {}

  async sync(user: RequestUser): Promise<TrainingSyncResult> {
    const result: TrainingSyncResult = { configured: this.provider.configured, created: 0, updated: 0, skipped: 0 };
    if (!this.provider.configured) return result;
    const completions = await this.provider.fetchCompletions(user.organisationId);
    for (const completion of completions) {
      const course = await this.prisma.trainingCourse.findFirst({ where: { organisationId: user.organisationId, externalCode: completion.externalCourseCode } });
      const person = await this.prisma.user.findFirst({
        where: { organisationId: user.organisationId, OR: [...(completion.employeeEmail ? [{ email: completion.employeeEmail.toLowerCase() }] : []), ...(completion.employeeId ? [{ employeeId: completion.employeeId }] : [])] },
        select: { id: true },
      });
      if (!course || !person) {
        result.skipped++;
        continue;
      }
      const data = { userId: person.id, courseId: course.id, completedAt: completion.completedAt, expiresAt: completion.expiresAt ?? expiryFor(completion.completedAt, course.validityMonths), score: completion.score ?? null };
      const existing = await this.prisma.trainingRecord.findFirst({ where: { organisationId: user.organisationId, source: 'BUDLEARN', externalReference: completion.externalReference } });
      if (existing) {
        await this.prisma.trainingRecord.update({ where: { id: existing.id }, data });
        result.updated++;
      } else {
        await this.prisma.trainingRecord.create({ data: { ...data, organisationId: user.organisationId, source: 'BUDLEARN', externalReference: completion.externalReference } });
        result.created++;
      }
    }
    await this.audit.record(user, { action: 'workforce.sync', entityType: 'TrainingRecord', metadata: { created: result.created, updated: result.updated, skipped: result.skipped } });
    return result;
  }
}
