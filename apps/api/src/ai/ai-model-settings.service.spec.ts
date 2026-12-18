import { AiModelSettingsService } from './ai-model-settings.service';
import { GEMINI_DEFAULT_MODEL, GEMINI_FAST_MODEL } from './constants/ai.constants';

function build(options: { saved?: { defaultModel?: string; fastModel?: string } | 'broken' | null; env?: Record<string, string>; keyed?: boolean }) {
  const findUnique = jest.fn(async () => {
    if (options.saved === 'broken') throw new Error('relation "platform_settings" does not exist');
    return options.saved ? { value: options.saved, updatedAt: new Date('2026-12-18'), updatedById: null } : null;
  });
  const upsert = jest.fn(async () => ({}));
  const prisma = { platformSetting: { findUnique, upsert }, platformAdmin: { findUnique: jest.fn(async () => null) } };
  const config = { get: (key: string) => options.env?.[key] };
  const audit = { record: jest.fn(async () => undefined) };
  const client = options.keyed === false ? null : { google: jest.fn() };
  return { service: new AiModelSettingsService(prisma as never, config as never, audit as never, client as never), upsert, audit };
}

describe('AiModelSettingsService', () => {
  it('uses the built-in names when nothing is saved or set', async () => {
    expect(await build({}).service.current()).toEqual({ default: GEMINI_DEFAULT_MODEL, fast: GEMINI_FAST_MODEL });
  });

  it('uses the server settings over the built-in names', async () => {
    const { service } = build({ env: { GEMINI_MODEL: 'gemini-2.5-pro' } });
    expect(await service.current()).toEqual({ default: 'gemini-2.5-pro', fast: GEMINI_FAST_MODEL });
  });

  it('uses the saved choice over both', async () => {
    const { service } = build({ saved: { defaultModel: 'gemini-3.5-flash', fastModel: 'gemini-3.5-flash-lite' }, env: { GEMINI_MODEL: 'gemini-2.5-pro' } });
    expect(await service.current()).toEqual({ default: 'gemini-3.5-flash', fast: 'gemini-3.5-flash-lite' });
    expect((await service.view()).source).toBe('saved');
  });

  it('carries on with the other names when the settings table cannot be read', async () => {
    expect(await build({ saved: 'broken' }).service.current()).toEqual({ default: GEMINI_DEFAULT_MODEL, fast: GEMINI_FAST_MODEL });
  });

  it('saves the choice and records who changed it, from what to what', async () => {
    const { service, upsert, audit } = build({});
    await service.update({ id: 'admin-1', name: 'Platform', organisationId: null } as never, { defaultModel: 'gemini-3.5-flash', fastModel: 'gemini-3.5-flash-lite' });
    expect(upsert).toHaveBeenCalledWith(expect.objectContaining({ create: expect.objectContaining({ updatedById: 'admin-1' }) }));
    expect(audit.record).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ action: 'platform.ai_models_changed', metadata: expect.objectContaining({ to: { default: 'gemini-3.5-flash', fast: 'gemini-3.5-flash-lite' } }) }));
  });

  it('says so, and calls nothing, when no key is set', async () => {
    const result = await build({ keyed: false }).service.test('gemini-3.5-flash');
    expect(result.ok).toBe(false);
    expect(result.message).toContain('No Gemini key');
  });
});
