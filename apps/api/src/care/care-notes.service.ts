import { Injectable, ServiceUnavailableException, UnprocessableEntityException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CareNoteAssistantStatus, CareNoteSuggestion, RequestUser } from '@growthplug-care/shared-types';
import { AiCompletionService } from '../ai/ai-completion.service';
import { AuditService } from '../audit/audit.service';
import { CareResidentService } from './care-resident.service';
import { CARED_FOR_RESIDENT_STATUSES, CARE_ACCESS_ACTIONS } from './constants/care.constants';
import { CARE_NOTE_MAXIMUM_OUTPUT_TOKENS, CARE_NOTE_MESSAGES, CARE_NOTE_SYSTEM_PROMPT } from './constants/care-note.constants';
import { RewriteCareNoteDto } from './dto/care-note.dto';
import { introducesFigures, maskNote, unmaskNote } from './helpers/care-note.helper';

/**
 * Offers a clearer wording of a carer's rough note. Nothing is saved here: the carer reads the
 * suggestion and decides. Note text is never logged.
 */
@Injectable()
export class CareNotesService {
  constructor(
    private readonly residents: CareResidentService,
    private readonly auditLog: AuditService,
    private readonly ai: AiCompletionService,
    private readonly config: ConfigService,
  ) {}

  /** Care notes are health data, so a Gemini key alone is not enough: someone has to switch this on as well. */
  private get enabled(): boolean {
    return this.ai.enabled && this.config.get<string>('CARE_NOTES_AI_ENABLED') === 'true';
  }

  status(): CareNoteAssistantStatus {
    return { enabled: this.enabled };
  }

  async rewrite(user: RequestUser, dto: RewriteCareNoteDto): Promise<CareNoteSuggestion> {
    const resident = dto.residentId ? await this.residents.require(user, dto.residentId, 'clinical:create', CARED_FOR_RESIDENT_STATUSES) : null;
    if (!this.enabled) throw new ServiceUnavailableException(CARE_NOTE_MESSAGES.off);
    const note = dto.text.trim();
    const masked = maskNote(note, resident ?? {});
    const suggestion = unmaskNote(await this.ask(masked.text), masked.replacements);
    if (introducesFigures(note, suggestion)) throw new UnprocessableEntityException(CARE_NOTE_MESSAGES.figures);
    if (resident) await this.residents.log(user, resident.id, CARE_ACCESS_ACTIONS.noteRewordingRequested);
    await this.auditLog.record(user, { action: 'care.note.rewording.requested', entityType: resident ? 'Resident' : 'CareNote', entityId: resident?.id ?? user.id, careHomeId: resident?.careHomeId });
    return { text: suggestion };
  }

  private async ask(text: string): Promise<string> {
    const result = await this.ai.text({ label: 'care-note-rewrite', instructions: CARE_NOTE_SYSTEM_PROMPT, prompt: `<note>\n${text}\n</note>`, maxOutputTokens: CARE_NOTE_MAXIMUM_OUTPUT_TOKENS });
    if (!result) throw new ServiceUnavailableException(CARE_NOTE_MESSAGES.unavailable);
    const answer = result.value.replace(/<\/?note>/g, '').trim();
    if (!answer) throw new UnprocessableEntityException(CARE_NOTE_MESSAGES.declined);
    return answer;
  }
}
