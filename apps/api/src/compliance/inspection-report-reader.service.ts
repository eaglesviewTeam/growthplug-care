import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Readable } from 'stream';
import { PrismaService } from '@growthplug-care/db';
import type { InspectionReportAnalysis, RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AiCompletionService } from '../ai/ai-completion.service';
import { AI_MODEL_DEFAULT } from '../ai/constants/ai.constants';
import type { AiFileInput } from '../ai/interfaces/ai.interfaces';
import { AuditService } from '../audit/audit.service';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { STORAGE_PROVIDER, type StorageProvider } from '../storage/interfaces/storage-provider.interface';
import { REPORT_FILE_MAX_BYTES, REPORT_FILES_READ, REPORT_READABLE_MIME_TYPES, REPORT_SYSTEM_PROMPT } from './constants/inspection-report.constants';
import { reportUserMessage, toAnalysis } from './helpers/inspection-report.helper';
import { InspectionReportSchema } from './schemas/inspection-report.schema';

async function readAll(stream: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
}

/**
 * Reads an official inspection report with Gemini and suggests the improvement actions it calls for. It saves nothing:
 * the manager chooses which suggestions become actions, so a wrong reading never reaches the action list by itself.
 */
@Injectable()
export class InspectionReportReaderService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly ai: AiCompletionService,
    private readonly audit: AuditService,
    @Inject(STORAGE_PROVIDER) private readonly storage: StorageProvider,
  ) {}

  async analyse(user: RequestUser, outcomeId: string): Promise<InspectionReportAnalysis> {
    const outcome = await this.prisma.inspectionOutcome.findFirst({ where: { ...scopeToOrganisation(user.organisationId, { id: outcomeId, deletedAt: null }), ...this.access.homeFilter(user, 'compliance:edit', 'careHomeId') } });
    if (!outcome) throw new NotFoundException('Inspection outcome not found.');
    if (!this.ai.enabled) throw new BadRequestException('AI is not switched on. Ask your administrator to add the Gemini key.');

    const attached = await this.prisma.evidence.findMany({
      where: { organisationId: user.organisationId, linkedEntityType: 'InspectionOutcome', linkedEntityId: outcome.id, deletedAt: null, recordType: null, mimeType: { in: [...REPORT_READABLE_MIME_TYPES] }, sizeBytes: { lte: REPORT_FILE_MAX_BYTES } },
      orderBy: { createdAt: 'desc' },
      take: REPORT_FILES_READ,
      select: { fileName: true, mimeType: true, storageKey: true },
    });
    const files: AiFileInput[] = [];
    for (const row of attached) files.push({ data: await readAll(await this.storage.read(row.storageKey)), mediaType: row.mimeType });
    if (!files.length && !outcome.summary?.trim()) {
      throw new BadRequestException('Attach the report as a PDF or text file, or write a summary of it, so there is something to read.');
    }

    const answer = await this.ai.object({
      label: 'inspection-report',
      model: AI_MODEL_DEFAULT,
      schema: InspectionReportSchema,
      instructions: REPORT_SYSTEM_PROMPT,
      prompt: reportUserMessage({ reference: outcome.reference, inspectorBody: outcome.inspectorBody, inspectedOn: outcome.inspectedAt.toISOString().slice(0, 10), overallRating: outcome.overallRating, domainRatings: (outcome.domainRatings ?? {}) as Record<string, string>, summary: outcome.summary }, null, files.length),
      files,
      maxOutputTokens: 8192,
    });
    if (!answer) throw new BadRequestException('The report could not be read just now. Please try again in a few minutes.');

    await this.audit.record(user, { action: 'inspection.outcome.report_read', entityType: 'InspectionOutcome', entityId: outcome.id, careHomeId: outcome.careHomeId, metadata: { files: files.length, suggestions: answer.value.suggestedActions.length } });
    const sources = [...attached.map((row) => row.fileName), ...(outcome.summary?.trim() ? ['The recorded summary'] : [])];
    return toAnalysis(answer.value, sources, answer.provider);
  }
}
