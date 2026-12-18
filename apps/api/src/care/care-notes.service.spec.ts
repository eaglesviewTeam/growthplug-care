import type { RequestUser } from '@growthplug-care/shared-types';
import { CareNotesService } from './care-notes.service';

const user = { id: 'u1', name: 'Carer', organisationId: 'o1' } as RequestUser;
const resident = { id: 'r1', careHomeId: 'h1', firstName: 'Margaret', lastName: 'Hill', preferredName: null };

function build(text: string | null, { aiOn = true, flag = 'true' } = {}) {
  const text$ = jest.fn().mockResolvedValue(text === null ? null : { value: text, provider: 'gemini:test' });
  const ai = { enabled: aiOn, text: text$ };
  const residents = { require: jest.fn().mockResolvedValue(resident), log: jest.fn() };
  const audit = { record: jest.fn() };
  const config = { get: jest.fn().mockReturnValue(flag) };
  const service = new CareNotesService(residents as never, audit as never, ai as never, config as never);
  return { service, ask: text$, audit };
}

describe('CareNotesService', () => {
  it('sends a masked note and returns the suggestion with the names restored', async () => {
    const { service, ask, audit } = build('[FIRST_NAME] ate all of her lunch.');
    expect(await service.rewrite(user, { text: 'margaret ate all lunch', residentId: 'r1' })).toEqual({ text: 'Margaret ate all of her lunch.' });
    expect(JSON.stringify(ask.mock.calls[0][0])).not.toMatch(/margaret/i);
    expect(JSON.stringify(audit.record.mock.calls)).not.toMatch(/lunch/);
  });

  it('refuses an unavailable answer and a changed figure', async () => {
    await expect(build(null).service.rewrite(user, { text: 'slept ok' })).rejects.toThrow('not available just now');
    await expect(build('   ').service.rewrite(user, { text: 'slept ok' })).rejects.toThrow('keep your own wording');
    await expect(build('Drank 300ml.').service.rewrite(user, { text: 'drank 200ml' })).rejects.toThrow('changed a number');
  });

  it('is off without a Gemini key or without the care notes switch', async () => {
    for (const options of [{ aiOn: false }, { flag: 'false' }]) {
      const { service } = build('x', options);
      expect(service.status()).toEqual({ enabled: false });
      await expect(service.rewrite(user, { text: 'slept ok' })).rejects.toThrow('not switched on');
    }
  });
});
