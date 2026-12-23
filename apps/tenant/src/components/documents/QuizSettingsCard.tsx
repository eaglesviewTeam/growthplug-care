'use client';

import { useCallback, useEffect, useState } from 'react';
import { POLICY_QUIZ_MAX_QUESTIONS, POLICY_QUIZ_PROMPT_MAX_LENGTH, POLICY_QUIZ_PROMPT_MIN_LENGTH, POLICY_QUIZ_SETTINGS_MIN_PASS_PERCENT, POLICY_QUIZ_SETTINGS_MIN_QUESTIONS, type PolicyQuizSettingsView } from '@growthplug-care/shared-types';
import { CheckboxField, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

/** How this organisation's policy quizzes are set up: how many questions, the pass mark and the wording AI is given. */
export function QuizSettingsCard() {
  const [saved, setSaved] = useState<PolicyQuizSettingsView | null>(null);
  const [followPolicy, setFollowPolicy] = useState(true);
  const [questionCount, setQuestionCount] = useState('20');
  const [passPercent, setPassPercent] = useState('90');
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const show = useCallback((settings: PolicyQuizSettingsView) => {
    setSaved(settings);
    setFollowPolicy(settings.questionCount === null);
    setQuestionCount(String(settings.questionCount ?? 20));
    setPassPercent(String(settings.passPercent));
    setPrompt(settings.prompt);
  }, []);

  useEffect(() => {
    services.documents.quizSettings.get().then(show).catch((caught) => setError(messageOf(caught)));
  }, [show]);

  async function save() {
    const count = Number(questionCount);
    const pass = Number(passPercent);
    if (!followPolicy && !(Number.isInteger(count) && count >= POLICY_QUIZ_SETTINGS_MIN_QUESTIONS && count <= POLICY_QUIZ_MAX_QUESTIONS)) return setError(`The number of questions must be between ${POLICY_QUIZ_SETTINGS_MIN_QUESTIONS} and ${POLICY_QUIZ_MAX_QUESTIONS}.`);
    if (!(Number.isInteger(pass) && pass >= POLICY_QUIZ_SETTINGS_MIN_PASS_PERCENT && pass <= 100)) return setError(`The pass mark must be between ${POLICY_QUIZ_SETTINGS_MIN_PASS_PERCENT} and 100.`);
    if (prompt.trim().length < POLICY_QUIZ_PROMPT_MIN_LENGTH) return setError(`Write at least ${POLICY_QUIZ_PROMPT_MIN_LENGTH} characters of instructions, or use GrowthPlug's wording.`);
    setError('');
    setBusy(true);
    try {
      show(await services.documents.quizSettings.update({ questionCount: followPolicy ? null : count, passPercent: pass, prompt }));
      toast('Quiz settings saved.');
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  async function resetAll() {
    setBusy(true);
    try {
      show(await services.documents.quizSettings.reset());
      setError('');
      toast('Quiz settings are back to GrowthPlug’s own.');
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  if (!saved) return error ? <div className="alert r" role="alert">{error}</div> : <div className="skeleton" style={{ height: 240 }} />;

  return (
    <section className="card" aria-labelledby="quiz-settings-title" style={{ marginTop: '1rem' }}>
      <h2 id="quiz-settings-title" style={{ marginTop: 0, fontSize: '1.1rem' }}>Policy quiz</h2>
      <p className="muted" style={{ marginTop: 0 }}>Choose how the quiz after each policy is set up. If you change nothing, GrowthPlug’s own settings are used: {saved.defaultPassPercent}% to pass, 20 to 50 questions depending on how long the policy is, and our own wording below.</p>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <CheckboxField label="Match the number of questions to the length of each policy (20 to 50)" checked={followPolicy} onChange={setFollowPolicy} />
      {followPolicy ? null : <TextField label="Number of questions" type="number" value={questionCount} onChange={setQuestionCount} hint={`Between ${POLICY_QUIZ_SETTINGS_MIN_QUESTIONS} and ${POLICY_QUIZ_MAX_QUESTIONS}. A very short policy may have fewer questions worth asking.`} />}
      <TextField label="Pass mark (%)" type="number" value={passPercent} onChange={setPassPercent} hint={`The share of questions someone must get right to earn the badge. Between ${POLICY_QUIZ_SETTINGS_MIN_PASS_PERCENT} and 100.`} />
      <TextAreaField label="How AI should write the questions" value={prompt} onChange={setPrompt} rows={9} hint={`${saved.isCustomPrompt ? 'This is your own wording.' : 'This is GrowthPlug’s wording.'} Up to ${POLICY_QUIZ_PROMPT_MAX_LENGTH} characters. The question types and the safety rules are always added for you.`} />
      <div className="row" style={{ gap: '.5rem', flexWrap: 'wrap' }}>
        <button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save quiz settings'}</button>
        <button type="button" className="btn" onClick={() => setPrompt(saved.defaultPrompt)} disabled={busy || prompt === saved.defaultPrompt}>Use GrowthPlug’s wording</button>
        <button type="button" className="btn" onClick={resetAll} disabled={busy}>Reset everything to GrowthPlug’s settings</button>
      </div>
    </section>
  );
}
