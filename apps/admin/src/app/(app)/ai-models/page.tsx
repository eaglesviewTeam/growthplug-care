'use client';

import { useEffect, useState } from 'react';
import type { AiModelSettingsView, AiModelTestResult } from '@growthplug-care/shared-types';
import { PageHeader, TextField, formatDate, toast } from '@growthplug-care/shared-ui';
import { AI_MODEL_SOURCE_LABELS } from '../../../constants/ai-models';
import { services } from '../../../lib/api';

type Role = 'default' | 'fast';

/** Which Gemini models the whole platform uses. A change applies within seconds, with no redeploy. */
export default function AiModelsPage() {
  const [settings, setSettings] = useState<AiModelSettingsView | null>(null);
  const [defaultModel, setDefaultModel] = useState('');
  const [fastModel, setFastModel] = useState('');
  const [tested, setTested] = useState<Partial<Record<Role, AiModelTestResult>>>({});
  const [testing, setTesting] = useState<Role | null>(null);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState('');

  function show(view: AiModelSettingsView) {
    setSettings(view);
    setDefaultModel(view.defaultModel);
    setFastModel(view.fastModel);
    setTested({});
  }

  useEffect(() => {
    services.platform.aiModels().then(show).catch(() => setProblem('The AI model settings could not be loaded.'));
  }, []);

  async function test(role: Role) {
    setTesting(role);
    try {
      const result = await services.platform.testAiModel((role === 'default' ? defaultModel : fastModel).trim());
      setTested((current) => ({ ...current, [role]: result }));
    } catch (error) {
      toast(error instanceof Error ? error.message : 'The test could not be run.', 'error');
    } finally {
      setTesting(null);
    }
  }

  async function save() {
    setSaving(true);
    setProblem('');
    try {
      show(await services.platform.setAiModels(defaultModel.trim(), fastModel.trim()));
      toast('AI models saved. They are used from the next request.');
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'The models could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  const changed = !!settings && (defaultModel.trim() !== settings.defaultModel || fastModel.trim() !== settings.fastModel);
  const result = (role: Role) => tested[role] ? <span className={tested[role]?.ok ? 'tone-g' : 'tone-r'} role="status">{tested[role]?.ok ? `✓ Answered in ${((tested[role]?.milliseconds ?? 0) / 1000).toFixed(1)}s` : `✗ ${tested[role]?.message}`}</span> : null;

  return (
    <>
      <PageHeader title="AI models" subtitle="Which Gemini models the assistant, drafting, report reading, evidence suggestions and policy quizzes use." />
      {problem ? <div className="alert r" role="alert">{problem}</div> : null}
      {settings && !settings.keyConfigured ? <div className="alert a"><span>No Gemini key is set on the server, so every AI feature answers from its built-in rules whatever is chosen here. Set <code>GEMINI_API_KEY</code> on the API to switch AI on.</span></div> : null}
      {settings ? (
        <div className="card">
          <datalist id="gemini-models">{settings.suggestions.map((name) => <option key={name} value={name} />)}</datalist>
          <p className="muted small-text" style={{ marginTop: 0 }}>
            In use now: {AI_MODEL_SOURCE_LABELS[settings.source]}
            {settings.updatedAt ? `, saved ${formatDate(settings.updatedAt)}${settings.updatedByName ? ` by ${settings.updatedByName}` : ''}` : ''}.
          </p>
          <div className="stack">
            <div>
              <TextField label="Careful model" value={defaultModel} onChange={setDefaultModel} suggestions={settings.suggestions} hint="For long or important work: reading inspection reports, regulatory changes and long answers. It is also the back-up when the quick model fails." />
              <div className="row" style={{ gap: '.6rem', marginTop: '-.4rem' }}>
                <button type="button" className="btn small" disabled={testing !== null || !defaultModel.trim()} onClick={() => void test('default')}>{testing === 'default' ? 'Testing…' : 'Test this model'}</button>
                {result('default')}
              </div>
            </div>
            <div>
              <TextField label="Quick model" value={fastModel} onChange={setFastModel} suggestions={settings.suggestions} hint="For sorting, short drafts and daily notes, where speed and cost matter more." />
              <div className="row" style={{ gap: '.6rem', marginTop: '-.4rem' }}>
                <button type="button" className="btn small" disabled={testing !== null || !fastModel.trim()} onClick={() => void test('fast')}>{testing === 'fast' ? 'Testing…' : 'Test this model'}</button>
                {result('fast')}
              </div>
            </div>
          </div>
          <p className="muted small-text">Names start with “gemini-”, for example gemini-3.5-flash. Test a name before you save it: a wrong name makes every AI feature quietly fall back to its built-in rules.</p>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn primary" disabled={!changed || saving} onClick={() => void save()}>{saving ? 'Saving…' : 'Save'}</button>
          </div>
        </div>
      ) : !problem ? <div className="skeleton" style={{ height: 220 }} /> : null}
    </>
  );
}
