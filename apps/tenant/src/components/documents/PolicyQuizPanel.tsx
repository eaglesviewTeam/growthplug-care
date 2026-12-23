'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { POLICY_QUIZ_OPTION_LETTERS, POLICY_QUIZ_TEXT_ANSWER_MAX_LENGTH, type PolicyQuizAnswer, type PolicyQuizQuestionView, type PolicyQuizResult, type PolicyQuizView } from '@growthplug-care/shared-types';
import { toast } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';
import { formatDuration } from '../../lib/format-duration';
import { messageOf } from '../../lib/validation';
import { PolicyBadge } from './PolicyBadge';
import { PolicyQuizReportCard } from './PolicyQuizReportCard';
import { PolicyQuizTimer } from './PolicyQuizTimer';

interface PolicyQuizPanelProps {
  acknowledgementId: string;
  onClose: () => void;
  /** Called when the badge is earned, so the list can show it. */
  onBadgeEarned: () => void;
}

const emptyAnswer = (question: PolicyQuizQuestionView): PolicyQuizAnswer => (question.type === 'MULTIPLE' ? [] : question.type === 'TEXT' ? '' : null);

const isAnswered = (answer: PolicyQuizAnswer | undefined): boolean =>
  typeof answer === 'number' || (Array.isArray(answer) && answer.length > 0) || (typeof answer === 'string' && answer.trim().length > 0);

const toggled = (current: PolicyQuizAnswer | undefined, optionIndex: number): number[] => {
  const chosen = Array.isArray(current) ? current : [];
  return chosen.includes(optionIndex) ? chosen.filter((value) => value !== optionIndex) : [...chosen, optionIndex].sort((a, b) => a - b);
};

const KIND_HINT: Record<PolicyQuizQuestionView['type'], string> = {
  SINGLE: 'Choose one answer.',
  MULTIPLE: 'Choose all that apply.',
  YES_NO: 'Yes or no.',
  TEXT: 'Type your answer in a few words.',
};

/** The questions after a policy, written by AI from the policy's own text. Passing earns the "policy understood" badge. */
export function PolicyQuizPanel({ acknowledgementId, onClose, onBadgeEarned }: PolicyQuizPanelProps) {
  const [quiz, setQuiz] = useState<PolicyQuizView | null>(null);
  const [problem, setProblem] = useState('');
  const [answers, setAnswers] = useState<PolicyQuizAnswer[]>([]);
  const [result, setResult] = useState<PolicyQuizResult | null>(null);
  const [busy, setBusy] = useState(false);

  const [attemptNumber, setAttemptNumber] = useState(0);

  useEffect(() => {
    let cancelled = false;
    services.documents.mine.quiz(acknowledgementId)
      .then((loaded) => { if (!cancelled) { setQuiz(loaded); setAnswers(loaded.questions.map(emptyAnswer)); } })
      .catch((error) => { if (!cancelled) setProblem(messageOf(error)); });
    return () => { cancelled = true; };
  }, [acknowledgementId, attemptNumber]);

  function setAnswer(index: number, value: PolicyQuizAnswer) {
    setAnswers((current) => current.map((existing, position) => (position === index ? value : existing)));
  }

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

  /** A new try gets a new set of questions, written for this person. */
  function retry() {
    setResult(null);
    setQuiz(null);
    setAttemptNumber((current) => current + 1);
  }

  if (problem) return <><div className="alert a" role="alert">{problem}</div><div className="row" style={{ justifyContent: 'flex-end', marginTop: '1rem', gap: '.5rem' }}><button type="button" className="btn" onClick={onClose}>Back to the policy</button><button type="button" className="btn primary" onClick={() => { setProblem(''); setQuiz(null); setAttemptNumber((current) => current + 1); }}>Try again</button></div></>;
  if (!quiz) return <div className="stack" aria-busy="true"><div className="skeleton" style={{ height: 48 }} /><div className="skeleton" style={{ height: 160 }} /><p className="muted small-text">Writing your own questions from the policy…</p></div>;

  return (
    <>
      {result ? (
        <div className={`alert ${result.passed ? 'g' : 'a'}`} role="status" style={{ display: 'flex', alignItems: 'center', gap: '.8rem' }}>
          {result.passed ? <PolicyBadge percent={result.percent} size={64} title="Policy understood" /> : null}
          <span>
            <strong>{result.passed ? 'Well done. You passed.' : 'Not quite yet.'}</strong> Attempt {result.attemptNumber}.{' '}
            You got {result.correctCount} of {result.totalQuestions} right ({result.percent}%). You need {result.passPercent}% to pass.
            {result.badgeEarned ? ' You have earned the “Policy understood” badge.' : result.passed ? ' Your “Policy understood” badge is on your profile.' : ''}
            {' '}It took you {formatDuration(result.durationSeconds)}.
          </span>
        </div>
      ) : (
        <>
          <div className="row between" style={{ gap: '.5rem', flexWrap: 'wrap' }}>
            <p className="muted" style={{ margin: 0 }}>Answer all {quiz.questions.length} questions. You need {quiz.passPercent}% to earn the “Policy understood” badge, and you keep trying, with new questions each time, until you pass.</p>
            <PolicyQuizTimer startSeconds={quiz.elapsedSeconds} running={!result} />
          </div>
          <p className="cell-sub" style={{ marginTop: '.2rem' }}>The quiz is timed from when you first see the questions. Take the time you need.</p>
        </>
      )}
      {result ? <PolicyQuizReportCard report={result.report} /> : null}
      <ol className="stack" style={{ paddingLeft: '1.2rem' }}>
        {quiz.questions.map((entry, index) => (
          <li key={entry.question}>
            <fieldset style={{ border: 0, padding: 0, margin: 0 }} disabled={!!result}>
              <legend style={{ fontWeight: 700, marginBottom: '.2rem' }}>{entry.question}</legend>
              <div className="cell-sub" style={{ marginBottom: '.3rem' }}>{KIND_HINT[entry.type]}</div>
              {entry.type === 'TEXT' ? (
                <div className="field"><input type="text" aria-label={entry.question} maxLength={POLICY_QUIZ_TEXT_ANSWER_MAX_LENGTH} value={typeof answers[index] === 'string' ? (answers[index] as string) : ''} onChange={(event) => setAnswer(index, event.target.value)} /></div>
              ) : entry.options.map((option, optionIndex) => {
                const multiple = entry.type === 'MULTIPLE';
                const chosen = answers[index];
                const checked = multiple ? Array.isArray(chosen) && chosen.includes(optionIndex) : chosen === optionIndex;
                return (
                  <label key={option} className="row" style={{ minHeight: 44, gap: '.6rem', alignItems: 'center', cursor: result ? 'default' : 'pointer' }}>
                    <input
                      type={multiple ? 'checkbox' : 'radio'}
                      name={`question-${index}`}
                      checked={checked}
                      onChange={() => setAnswer(index, multiple ? toggled(chosen, optionIndex) : optionIndex)}
                    />
                    <span>{entry.type === 'YES_NO' ? option : `${POLICY_QUIZ_OPTION_LETTERS[optionIndex]}. ${option}`}</span>
                  </label>
                );
              })}
            </fieldset>
            {result ? <p className={`small-text ${result.feedback[index]?.correct ? '' : 'muted'}`} style={{ marginBottom: 0 }}>{result.feedback[index]?.correct ? '✓ Correct' : `✗ Not right. ${result.feedback[index]?.explanation ?? ''}`}</p> : null}
          </li>
        ))}
      </ol>
      <p className="muted small-text">Your questions are written by AI from the policy text, to suit your role. Your manager can see them and your answers. If one looks wrong, tell your manager.</p>
      <div className="row" style={{ justifyContent: 'flex-end', gap: '.5rem', flexWrap: 'wrap' }}>
        <button type="button" className="btn" onClick={onClose}>Back to the policy</button>
        <Link href="/documents/quiz-history/" className="btn">My quiz history</Link>
        {result && !result.passed ? <button type="button" className="btn primary" style={{ minHeight: 48 }} onClick={retry}>Try again</button> : null}
        {!result ? <button type="button" className="btn primary" style={{ minHeight: 48 }} disabled={busy || answers.some((value) => !isAnswered(value))} onClick={submit}>{busy ? 'Marking…' : 'Send my answers'}</button> : null}
      </div>
    </>
  );
}
