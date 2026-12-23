import { BadRequestException, Injectable } from '@nestjs/common';
import type { AiDraftPurpose, AiDraftResult } from '@growthplug-care/shared-types';
import { wrapUntrusted } from '../assistant/helpers/prompt.helper';
import { AiCompletionService } from './ai-completion.service';
import { AI_REVIEW_NOTICE } from './constants/ai.constants';
import { AI_DRAFT_BRIEFS, AI_DRAFT_SYSTEM_PROMPT } from './constants/ai-draft.constants';
import type { AiDraftDto } from './dto/ai-draft.dto';

/** A first version of the wording of an action, for the manager to read and change. */
@Injectable()
export class AiDraftService {
  constructor(private readonly ai: AiCompletionService) {}

  async draft(dto: AiDraftDto): Promise<AiDraftResult> {
    if (!this.ai.enabled) throw new BadRequestException('AI is not switched on. Ask your administrator to add the Gemini key.');
    const purpose = dto.purpose as AiDraftPurpose;
    const prompt = [`${AI_DRAFT_BRIEFS[purpose]}`, purpose === 'GENERAL' && dto.fieldLabel?.trim() ? wrapUntrusted('name of the box', dto.fieldLabel) : '', wrapUntrusted('what needs putting right', dto.title), dto.details?.trim() ? wrapUntrusted('what is already written', dto.details) : '', dto.instruction?.trim() ? wrapUntrusted('what the person asked for; follow its wording and focus', dto.instruction) : 'The person gave no instruction: write it fresh from the title.'].filter(Boolean).join('\n\n');
    const answer = await this.ai.text({ label: `draft-${purpose.toLowerCase()}`, instructions: AI_DRAFT_SYSTEM_PROMPT, prompt, maxOutputTokens: 800 });
    const text = answer?.value.trim();
    if (!answer || !text) throw new BadRequestException('A draft could not be written just now. Please try again in a few minutes.');
    return { text, provider: answer.provider, notice: AI_REVIEW_NOTICE };
  }
}
