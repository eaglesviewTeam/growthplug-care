import type { AiCompletionService } from '../../ai/ai-completion.service';
import { IntelligenceAiService } from './intelligence-ai.service';

const reply = (text: string | null): AiCompletionService => ({ enabled: text !== null, label: 'gemini', text: jest.fn().mockResolvedValue(text === null ? null : { value: text, provider: 'gemini:gemini-2.5-pro' }) }) as unknown as AiCompletionService;
const validate = (raw: unknown) => (raw && typeof raw === 'object' && 'ok' in raw ? (raw as { ok: boolean }) : null);

describe('IntelligenceAiService', () => {
  it('returns null when the model gave no answer, as with no key or a failed call', async () => {
    expect(await new IntelligenceAiService(reply(null)).completeJson({ system: 's', user: 'u', validate })).toBeNull();
  });

  it('returns the validated value from a fenced JSON reply, labelled with the model that answered', async () => {
    const completion = reply('```json\n{"ok": true}\n```');
    const result = await new IntelligenceAiService(completion).completeJson({ system: 's', user: 'u', validate });
    expect(result).toEqual({ value: { ok: true }, label: 'gemini:gemini-2.5-pro' });
    expect(completion.text).toHaveBeenCalledWith(expect.objectContaining({ prompt: 'u', instructions: expect.stringContaining('s') }), true);
  });

  it('returns null for text that is not JSON or fails validation', async () => {
    expect(await new IntelligenceAiService(reply('Sorry, I cannot')).completeJson({ system: 's', user: 'u', validate })).toBeNull();
    expect(await new IntelligenceAiService(reply('{"other": 1}')).completeJson({ system: 's', user: 'u', validate })).toBeNull();
  });
});
