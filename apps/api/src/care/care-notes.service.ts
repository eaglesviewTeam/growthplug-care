import { Inject, Injectable, Logger, Optional, ServiceUnavailableException, UnprocessableEntityException } from '@nestjs/common';
import type { CareNoteAssistantStatus, CareNoteSuggestion, RequestUser } from '@growthplug-care/shared-types';
import { AuditService } from '../audit/audit.service';
import { CareResidentService } from './care-resident.service';
import { CARED_FOR_RESIDENT_STATUSES, CARE_ACCESS_ACTIONS } from './constants/care.constants';
import { CARE_NOTE_FALLBACK_BETA, CARE_NOTE_FALLBACK_MODELS, CARE_NOTE_MAXIMUM_OUTPUT_TOKENS, CARE_NOTE_MESSAGES, CARE_NOTE_SYSTEM_PROMPT } from './constants/care-note.constants';
import { RewriteCareNoteDto } from './dto/care-note.dto';
import { introducesFigures, maskNote, unmaskNote } from './helpers/care-note.helper';
import { CARE_NOTE_MESSAGES_CLIENT, CARE_NOTE_MODEL, type CareNoteMessagesClient } from './interfaces/care-note.interface';

/**
 * Offers a clearer wording of a carer's rough note. Nothing is saved here: the carer reads the
 * suggestion and decides. Note text is never logged.
 */
@Injectable()
export class CareNotesService {
  private readonly logger = new Logger(CareNotesService.name);

  constructor(
    private readonly residents: CareResidentService,
    private readonly auditLog: AuditService,
    @Optional() @Inject(CARE_NOTE_MESSAGES_CLIENT) private readonly client: CareNoteMessagesClient | null,
    @Inject(CARE_NOTE_MODEL) private readonly model: string,
  ) {}

  status(): CareNoteAssistantStatus {
    return { enabled: !!this.client };
  }

  async rewrite(user: RequestUser, dto: RewriteCareNoteDto): Promise<CareNoteSuggestion> {
    const resident = dto.residentId ? await this.residents.require(user, dto.residentId, 'clinical:create', CARED_FOR_RESIDENT_STATUSES) : null;
    if (!this.client) throw new ServiceUnavailableException(CARE_NOTE_MESSAGES.off);
    const note = dto.text.trim();
    const masked = maskNote(note, resident ?? {});
    const suggestion = unmaskNote(await this.ask(this.client, masked.text), masked.replacements);
    if (introducesFigures(note, suggestion)) throw new UnprocessableEntityException(CARE_NOTE_MESSAGES.figures);
    if (resident) await this.residents.log(user, resident.id, CARE_ACCESS_ACTIONS.noteRewordingRequested);
    await this.auditLog.record(user, { action: 'care.note.rewording.requested', entityType: resident ? 'Resident' : 'CareNote', entityId: resident?.id ?? user.id, careHomeId: resident?.careHomeId });
    return { text: suggestion };
  }

  private async ask(client: CareNoteMessagesClient, text: string): Promise<string> {
    const extras = CARE_NOTE_FALLBACK_MODELS.includes(this.model) ? { output_config: { effort: 'low' as const }, betas: [CARE_NOTE_FALLBACK_BETA], fallbacks: 'default' as const } : {};
    let response: Awaited<ReturnType<CareNoteMessagesClient['beta']['messages']['create']>>;
    try {
      response = await client.beta.messages.create({ model: this.model, max_tokens: CARE_NOTE_MAXIMUM_OUTPUT_TOKENS, system: CARE_NOTE_SYSTEM_PROMPT, messages: [{ role: 'user', content: `<note>\n${text}\n</note>` }], ...extras });
    } catch (error) {
      this.logger.warn(`Note rewording failed (${error instanceof Error ? error.constructor.name : 'unknown'}).`);
      throw new ServiceUnavailableException(CARE_NOTE_MESSAGES.unavailable);
    }
    if (response.stop_reason === 'refusal') throw new UnprocessableEntityException(CARE_NOTE_MESSAGES.declined);
    if (response.stop_reason === 'max_tokens') throw new UnprocessableEntityException(CARE_NOTE_MESSAGES.tooLong);
    const answer = response.content.filter((block) => block.type === 'text').map((block) => block.text ?? '').join('').replace(/<\/?note>/g, '').trim();
    if (!answer) throw new ServiceUnavailableException(CARE_NOTE_MESSAGES.unavailable);
    return answer;
  }
}
