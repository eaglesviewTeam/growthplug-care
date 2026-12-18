'use client';

import { useEffect, useState } from 'react';
import type { PolicyQuizResult, PolicyQuizView } from '@growthplug-care/shared-types';
import { toast } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';
import { PolicyBadge } from './PolicyBadge';
import { messageOf } from '../../lib/validation';

interface PolicyQuizPanelProps {
  acknowledgementId: string;
  onClose: () => void;
  /** Called when the badge is earned, so the list can show it. */
  onBadgeEarned: () => void;
}

/** The questions after a policy, written by AI from the policy's own text. Passing earns the "policy understood" badge. */
export function PolicyQuizPanel({ acknowledgementId, onClose, onBadgeEarned }: PolicyQuizPanelProps) {
  const [quiz, setQuiz] = useState<PolicyQuizView | null>(null);
  const [problem, setProblem] = useState('');
  const [answers, setAnswers] = useState<number[]>([]);
  const [result, setResult] = useState<PolicyQuizResult | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    services.documents.mine.quiz(acknowledgementId)
      .then((loaded) => { if (!cancelled) { setQuiz(loaded); setAnswers(loaded.questions.map(() => -1)); } })
      .catch((error) => { if (!cancelled) setProblem(messageOf(error)); });
    return () => { cancelled = true; };
  }, [acknowledgementId]);

  async function submit() {
    if (!quiz) return;
    setBusy(true);
    try {
      const graded = await services.documents.mine.submitQuiz(acknowledgementId, { answers });
      setResult(graded);
      if (graded.badgeEarned) onBadgeEarned();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  function retry() {
    setResult(null);
    setAnswers((current) => current.map(() => -1));
  }

  if (problem) return <><div className="alert a" role="alert">{problem}</div><div className="row" style={{ justifyContent: 'flex-end', marginTop: '1rem' }}><button type="button" className="btn" onClick={onClose}>Back to the policy</button></div></>;
  if (!quiz) return <div className="stack" aria-busy="true"><div className="skeleton" style={{ height: 48 }} /><div className="skeleton" style={{ height: 160 }} /><p className="muted small-text">Writing your questions from the policy…</p></div>;

  return (
    <>
      {result ? (
        <div className={`alert ${result.passed ? 'g' : 'a'}`} role="status" style={{ display: 'flex', alignItems: 'center', gap: '.8rem' }}>
          {result.passed ? <PolicyBadge percent={result.percent} size={64} title="Policy understood" /> : null}
          <span>
            <strong>{result.passed ? 'Well done. You passed.' : 'Not quite yet.'}</strong>{' '}
            You got {result.correctCount} of {result.totalQuestions} right ({result.percent}%). You need {result.passPercent}% to pass.
            {result.badgeEarned ? ' You have earned the “Policy understood” badge.' : result.passed ? ' Your “Policy understood” badge is on your profile.' : ''}
          </span>
        </div>
      ) : <p className="muted">Answer all {quiz.questions.length} questions. You need {quiz.passPercent}% to earn the “Policy understood” badge, and you can try again.</p>}
      <ol className="stack" style={{ paddingLeft: '1.2rem' }}>
        {quiz.questions.map((entry, index) => (
          <li key={entry.question}>
            <fieldset style={{ border: 0, padding: 0, margin: 0 }} disabled={!!result}>
              <legend style={{ fontWeight: 700, marginBottom: '.4rem' }}>{entry.question}</legend>
              {entry.options.map((option, optionIndex) => (
                <label key={option} className="row" style={{ minHeight: 44, gap: '.6rem', alignItems: 'center', cursor: result ? 'default' : 'pointer' }}>
                  <input type="radio" name={`question-${index}`} checked={answers[index] === optionIndex} onChange={() => setAnswers((current) => current.map((value, position) => (position === index ? optionIndex : value)))} />
                  <span>{option}</span>
                </label>
              ))}
            </fieldset>
            {result ? <p className={`small-text ${result.feedback[index]?.correct ? '' : 'muted'}`} style={{ marginBottom: 0 }}>{result.feedback[index]?.correct ? '✓ Correct' : `✗ Not right. ${result.feedback[index]?.explanation ?? ''}`}</p> : null}
          </li>
        ))}
      </ol>
      <p className="muted small-text">Questions are written by AI from the policy text. If one looks wrong, tell your manager.</p>
      <div className="row" style={{ justifyContent: 'flex-end', gap: '.5rem', flexWrap: 'wrap' }}>
        <button type="button" className="btn" onClick={onClose}>Back to the policy</button>
        {result && !result.passed ? <button type="button" className="btn primary" style={{ minHeight: 48 }} onClick={retry}>Try again</button> : null}
        {!result ? <button type="button" className="btn primary" style={{ minHeight: 48 }} disabled={busy || answers.some((value) => value < 0)} onClick={submit}>{busy ? 'Marking…' : 'Send my answers'}</button> : null}
      </div>
    </>
  );
}
