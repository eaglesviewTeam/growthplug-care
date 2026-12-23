import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { POLICY_QUIZ_PASS_PERCENT, type PolicyQuizSettingsView, type RequestUser } from '@growthplug-care/shared-types';
import { AuditService } from '../audit/audit.service';
import { QUIZ_DEFAULT_PROMPT, QUIZ_PROMPT_GUARD } from './constants/policy-quiz.constants';
import type { UpdatePolicyQuizSettingsDto } from './dto/policy-quiz-settings.dto';
import type { PolicyQuizSettingsInUse } from './interfaces/policy-quiz.interface';

/** How an organisation wants its policy quizzes written and marked. Without a saved row the built-in defaults apply. */
@Injectable()
export class DocumentQuizSettingsService {
  constructor(private readonly prisma: PrismaService, private readonly auditLog: AuditService) {}

  /** What the quiz writer and marker use for this organisation. */
  async inUse(organisationId: string): Promise<PolicyQuizSettingsInUse> {
    const row = await this.prisma.documentQuizSettings.findUnique({ where: { organisationId } });
    return {
      questionCount: row?.questionCount ?? null,
      passPercent: row?.passPercent ?? POLICY_QUIZ_PASS_PERCENT,
      instructions: `${row?.customPrompt?.trim() || QUIZ_DEFAULT_PROMPT}\n${QUIZ_PROMPT_GUARD}`,
    };
  }

  async view(organisationId: string): Promise<PolicyQuizSettingsView> {
    const row = await this.prisma.documentQuizSettings.findUnique({ where: { organisationId } });
    const custom = row?.customPrompt?.trim() || null;
    return {
      questionCount: row?.questionCount ?? null,
      passPercent: row?.passPercent ?? POLICY_QUIZ_PASS_PERCENT,
      prompt: custom ?? QUIZ_DEFAULT_PROMPT,
      isCustomPrompt: !!custom,
      defaultPrompt: QUIZ_DEFAULT_PROMPT,
      defaultPassPercent: POLICY_QUIZ_PASS_PERCENT,
    };
  }

  /** Saves the settings. Wording equal to GrowthPlug's own is stored as "no custom wording", so the default can still improve. */
  async update(user: RequestUser, dto: UpdatePolicyQuizSettingsDto): Promise<PolicyQuizSettingsView> {
    const wording = dto.prompt?.trim() ?? '';
    const customPrompt = wording && wording !== QUIZ_DEFAULT_PROMPT.trim() ? wording : null;
    const data = { questionCount: dto.questionCount, passPercent: dto.passPercent, customPrompt, updatedById: user.id };
    await this.prisma.documentQuizSettings.upsert({ where: { organisationId: user.organisationId }, create: { organisationId: user.organisationId, ...data }, update: data });
    await this.auditLog.record(user, { action: 'document.quiz_settings_updated', entityType: 'Organisation', entityId: user.organisationId, metadata: { questionCount: dto.questionCount, passPercent: dto.passPercent, customPrompt: !!customPrompt } });
    return this.view(user.organisationId);
  }

  /** Back to GrowthPlug's own settings: the number follows the policy, 90%, and the built-in wording. */
  async reset(user: RequestUser): Promise<PolicyQuizSettingsView> {
    await this.prisma.documentQuizSettings.deleteMany({ where: { organisationId: user.organisationId } });
    await this.auditLog.record(user, { action: 'document.quiz_settings_reset', entityType: 'Organisation', entityId: user.organisationId });
    return this.view(user.organisationId);
  }
}
