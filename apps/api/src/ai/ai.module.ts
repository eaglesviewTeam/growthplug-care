import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AiCompletionService } from './ai-completion.service';
import { AiDraftController } from './ai-draft.controller';
import { AiDraftService } from './ai-draft.service';
import { GEMINI_MODELS } from './ai.tokens';
import { AI_MODEL_DEFAULT, AI_MODEL_FAST, GEMINI_DEFAULT_MODEL, GEMINI_FAST_MODEL } from './constants/ai.constants';
import type { GeminiModels } from './interfaces/ai.interfaces';

/**
 * Gemini for the whole API: a careful default model and a fast one that falls back to it. The key is GEMINI_API_KEY;
 * with none set the module still loads and every AI feature answers from its rules.
 */
@Global()
@Module({
  controllers: [AiDraftController],
  providers: [
    {
      provide: GEMINI_MODELS,
      inject: [ConfigService],
      useFactory: (config: ConfigService): GeminiModels | null => {
        const apiKey = config.get<string>('GEMINI_API_KEY');
        if (!apiKey) return null;
        const google = createGoogleGenerativeAI({ apiKey });
        return {
          [AI_MODEL_DEFAULT]: google(config.get<string>('GEMINI_MODEL') || GEMINI_DEFAULT_MODEL),
          [AI_MODEL_FAST]: google(config.get<string>('GEMINI_FAST_MODEL') || GEMINI_FAST_MODEL),
        };
      },
    },
    AiCompletionService,
    AiDraftService,
  ],
  exports: [AiCompletionService],
})
export class GeminiAiModule {}
