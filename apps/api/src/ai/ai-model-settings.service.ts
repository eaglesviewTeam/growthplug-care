import { generateText } from 'ai';
import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '@growthplug-care/db';
import { AI_MODELS_SETTING_KEY, AI_MODEL_SUGGESTIONS, type AiModelSettingsView, type AiModelSource, type AiModelTestResult, type RequestUser } from '@growthplug-care/shared-types';
import { AuditService } from '../audit/audit.service';
import { GEMINI_CLIENT } from './ai.tokens';
import { AI_MODEL_TEST_TIMEOUT_MS, AI_SETTINGS_CACHE_MS, GEMINI_DEFAULT_MODEL, GEMINI_FAST_MODEL } from './constants/ai.constants';
import type { GeminiClient, GeminiModelNames } from './interfaces/ai.interfaces';

/**
 * Which Gemini models the AI features use. A platform administrator can change them without a redeploy: the saved choice
 * wins, then GEMINI_MODEL and GEMINI_FAST_MODEL from the environment, then the built-in names. The saved choice is cached
 * for a few seconds, and a database that cannot be read just means the environment or built-in names are used.
 */
@Injectable()
export class AiModelSettingsService {
  private readonly logger = new Logger(AiModelSettingsService.name);
  private cached: { names: GeminiModelNames; source: AiModelSource; expires: number } | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
    @Optional() @Inject(GEMINI_CLIENT) private readonly client: GeminiClient | null,
  ) {}

  /** The names to use right now. Never throws. */
  async current(): Promise<GeminiModelNames> {
    return (await this.resolve()).names;
  }

  async view(): Promise<AiModelSettingsView> {
    this.cached = null;
    const { names, source } = await this.resolve();
    const row = await this.prisma.platformSetting.findUnique({ where: { key: AI_MODELS_SETTING_KEY } }).catch(() => null);
    const updatedBy = row?.updatedById ? await this.prisma.platformAdmin.findUnique({ where: { id: row.updatedById }, select: { name: true } }).catch(() => null) : null;
    return {
      defaultModel: names.default,
      fastModel: names.fast,
      source,
      keyConfigured: !!this.client,
      suggestions: [...AI_MODEL_SUGGESTIONS],
      updatedAt: row && source === 'saved' ? row.updatedAt.toISOString() : null,
      updatedByName: source === 'saved' ? updatedBy?.name ?? null : null,
    };
  }

  async update(actor: RequestUser, input: { defaultModel: string; fastModel: string }): Promise<AiModelSettingsView> {
    const before = await this.current();
    const value = { defaultModel: input.defaultModel, fastModel: input.fastModel };
    await this.prisma.platformSetting.upsert({
      where: { key: AI_MODELS_SETTING_KEY },
      create: { key: AI_MODELS_SETTING_KEY, value, updatedById: actor.id },
      update: { value, updatedById: actor.id },
    });
    this.cached = null;
    await this.audit.record(actor, { action: 'platform.ai_models_changed', entityType: 'PlatformSetting', entityId: AI_MODELS_SETTING_KEY, organisationId: null, metadata: { from: before, to: { default: input.defaultModel, fast: input.fastModel } } });
    return this.view();
  }

  /** Asks the model one tiny question, so a mistyped or unavailable name is found before it is saved. */
  async test(model: string): Promise<AiModelTestResult> {
    const started = Date.now();
    if (!this.client) return { ok: false, model, milliseconds: 0, message: 'No Gemini key is set on the server, so no model can be tried.' };
    try {
      await generateText({ model: this.client.google(model), prompt: 'Reply with the single word OK.', maxOutputTokens: 32, maxRetries: 0, abortSignal: AbortSignal.timeout(AI_MODEL_TEST_TIMEOUT_MS) });
      return { ok: true, model, milliseconds: Date.now() - started, message: 'The model answered.' };
    } catch (error) {
      this.logger.warn(`Model test for ${model} failed (${error instanceof Error ? error.constructor.name : 'unknown'}).`);
      return { ok: false, model, milliseconds: Date.now() - started, message: 'The model did not answer. Check the name is right and that your key can use it.' };
    }
  }

  private async resolve(): Promise<{ names: GeminiModelNames; source: AiModelSource }> {
    if (this.cached && this.cached.expires > Date.now()) return this.cached;
    const fromEnvironment = { default: this.config.get<string>('GEMINI_MODEL') || '', fast: this.config.get<string>('GEMINI_FAST_MODEL') || '' };
    let resolved: { names: GeminiModelNames; source: AiModelSource } = {
      names: { default: fromEnvironment.default || GEMINI_DEFAULT_MODEL, fast: fromEnvironment.fast || GEMINI_FAST_MODEL },
      source: fromEnvironment.default || fromEnvironment.fast ? 'environment' : 'builtin',
    };
    try {
      const row = await this.prisma.platformSetting.findUnique({ where: { key: AI_MODELS_SETTING_KEY } });
      const saved = row?.value as { defaultModel?: string; fastModel?: string } | null | undefined;
      if (saved?.defaultModel && saved.fastModel) resolved = { names: { default: saved.defaultModel, fast: saved.fastModel }, source: 'saved' };
    } catch {
      // The settings table may not exist yet (migration pending): keep the environment or built-in names.
    }
    this.cached = { ...resolved, expires: Date.now() + AI_SETTINGS_CACHE_MS };
    return resolved;
  }
}
