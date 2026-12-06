import type { RequestUser } from '@growthplug-care/shared-types';
import { CareNotesService } from './care-notes.service';
import type { CareNoteMessagesClient } from './interfaces/care-note.interface';

const user = { id: 'u1', name: 'Carer', organisationId: 'o1' } as RequestUser;
const resident = { id: 'r1', careHomeId: 'h1', firstName: 'Margaret', lastName: 'Hill', preferredName: null };

function build(text: string, stopReason = 'end_turn', model = 'claude-sonnet-5-5') {
  const create = jest.fn().mockResolvedValue({ stop_reason: stopReason, content: [{ type: 'text', text }] });
  const residents = { require: jest.fn().mockResolvedValue(resident), log: jest.fn() };
  const audit = { record: jest.fn() };
  const service = new CareNotesService(residents as never, audit as never, { beta: { messages: { create } } } as CareNoteMessagesClient, model);
  return { service, create, residents, audit };
}

describe('CareNotesService', () => {
  it('sends a masked note and returns the suggestion with the names restored', async () => {
    const { service, create, audit } = build('[FIRST_NAME] ate all of her lunch.');
    expect(await service.rewrite(user, { text: 'margaret ate all lunch', residentId: 'r1' })).toEqual({ text: 'Margaret ate all of her lunch.' });
    const sent = create.mock.calls[0][0];
    expect(JSON.stringify(sent)).not.toMatch(/margaret/i);
    expect(sent.fallbacks).toBe('default');
    expect(JSON.stringify(audit.record.mock.calls)).not.toMatch(/lunch/);
  });

  it('leaves out settings that other models may not accept', async () => {
    const { service, create } = build('Slept well.', 'end_turn', 'another-model');
    await service.rewrite(user, { text: 'slept ok' });
    expect(create.mock.calls[0][0]).not.toHaveProperty('fallbacks');
    expect(create.mock.calls[0][0]).not.toHaveProperty('output_config');
  });

  it('refuses a refusal, a cut off answer and a changed figure', async () => {
    await expect(build('', 'refusal').service.rewrite(user, { text: 'slept ok' })).rejects.toThrow('keep your own wording');
    await expect(build('Slept', 'max_tokens').service.rewrite(user, { text: 'slept ok' })).rejects.toThrow('too long');
    await expect(build('Drank 300ml.').service.rewrite(user, { text: 'drank 200ml' })).rejects.toThrow('changed a number');
  });

  it('is off without a client', async () => {
    const service = new CareNotesService({} as never, {} as never, null, 'm');
    expect(service.status()).toEqual({ enabled: false });
    await expect(service.rewrite(user, { text: 'slept ok' })).rejects.toThrow('not switched on');
  });
});
