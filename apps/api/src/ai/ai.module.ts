import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AiCompletionService } from './ai-completion.service';
import { AiDraftController } from './ai-draft.controller';
import { AiDraftService } from './ai-draft.service';
import { AiModelSettingsService } from './ai-model-settings.service';
import { AiSettingsController } from './ai-settings.controller';
import { GEMINI_CLIENT } from './ai.tokens';
import type { GeminiClient } from './interfaces/ai.interfaces';

/**
 * Gemini for the whole API: a careful default model and a fast one that falls back to it. The key is GEMINI_API_KEY;
 * with none set the module still loads and every AI feature answers from its rules. Which models are used is chosen
 * by a platform administrator (see AiModelSettingsService), not fixed here.
 */
@Global()
@Module({
  controllers: [AiDraftController, AiSettingsController],
  providers: [
    {
      provide: GEMINI_CLIENT,
      inject: [ConfigService],
      useFactory: (config: ConfigService): GeminiClient | null => {
        const apiKey = config.get<string>('GEMINI_API_KEY');
        return apiKey ? { google: createGoogleGenerativeAI({ apiKey }) } : null;
      },
    },
    AiModelSettingsService,
    AiCompletionService,
    AiDraftService,
  ],
  exports: [AiCompletionService, AiModelSettingsService],
})
export class GeminiAiModule {}
