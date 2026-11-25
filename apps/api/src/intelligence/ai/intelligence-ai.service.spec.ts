import { IntelligenceAiService } from './intelligence-ai.service';
import type { IntelligenceMessagesClient } from '../interfaces/intelligence.interfaces';

const reply = (text: string, stopReason = 'end_turn'): IntelligenceMessagesClient => ({ messages: { create: jest.fn().mockResolvedValue({ stop_reason: stopReason, content: [{ type: 'text', text }] }) } });
const validate = (raw: unknown) => (raw && typeof raw === 'object' && 'ok' in raw ? (raw as { ok: boolean }) : null);

describe('IntelligenceAiService', () => {
  it('is off without a client and returns null without calling anything', async () => {
    const service = new IntelligenceAiService(null, null);
    expect(service.enabled).toBe(false);
    expect(service.label).toBe('rules');
    expect(await service.completeJson({ system: 's', user: 'u', validate })).toBeNull();
  });

  it('returns the validated value from a fenced JSON reply, using the model it was given', async () => {
    const client = reply('```json\n{"ok": true}\n```');
    const result = await new IntelligenceAiService(client, 'claude-sonnet-5-5').completeJson({ system: 's', user: 'u', validate });
    expect(result).toEqual({ value: { ok: true }, label: 'anthropic:claude-sonnet-5-5' });
    expect(client.messages.create).toHaveBeenCalledWith(expect.objectContaining({ model: 'claude-sonnet-5-5', system: 's', messages: [{ role: 'user', content: 'u' }] }));
  });

  it('returns null for text that is not JSON, a failed validation, a refusal and an API error', async () => {
    const service = (client: IntelligenceMessagesClient) => new IntelligenceAiService(client, 'm');
    expect(await service(reply('Sorry, I cannot')).completeJson({ system: 's', user: 'u', validate })).toBeNull();
    expect(await service(reply('{"other": 1}')).completeJson({ system: 's', user: 'u', validate })).toBeNull();
    expect(await service(reply('{"ok": true}', 'refusal')).completeJson({ system: 's', user: 'u', validate })).toBeNull();
    const failing: IntelligenceMessagesClient = { messages: { create: jest.fn().mockRejectedValue(new Error('network')) } };
    expect(await service(failing).completeJson({ system: 's', user: 'u', validate })).toBeNull();
  });
});
