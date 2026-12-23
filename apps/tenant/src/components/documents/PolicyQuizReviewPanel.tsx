'use client';

import { useEffect, useState } from 'react';
import { POLICY_QUIZ_OPTION_LETTERS, type PolicyQuizReview, PolicyQuizReviewAttempt, PolicyQuizReviewQuestion, PolicyQuizReviewSet, PolicyQuizAnswer } from '@growthplug-care/shared-types';
import { StatusBadge, formatDate } from '@growthplug-care/shared-ui';
import { VERY_FAST_SECONDS_PER_QUESTION } from '../../constants/documents';
import { services } from '../../lib/api';
import { formatDuration } from '../../lib/format-duration';
import { PolicyQuizReportCard } from './PolicyQuizReportCard';

const KIND_LABEL = { SINGLE: 'one answer', MULTIPLE: 'choose all that apply', YES_NO: 'yes or no', TEXT: 'typed answer' } as const;

const answerText = (entry: PolicyQuizReviewQuestion, answer: PolicyQuizAnswer | undefined): string => {
  if (entry.type === 'TEXT') return typeof answer === 'string' && answer.trim() ? answer : 'No answer';
  const picked = Array.isArray(answer) ? answer : typeof answer === 'number' ? [answer] : [];
  return picked.length ? picked.map((index) => `${POLICY_QUIZ_OPTION_LETTERS[index] ?? '?'}. ${entry.options[index] ?? ''}`).join('; ') : 'No answer';
};

const rightText = (entry: PolicyQuizReviewQuestion): string =>
  entry.type === 'TEXT' ? entry.acceptedAnswers.join(' / ') : entry.correctIndexes.map((index) => `${POLICY_QUIZ_OPTION_LETTERS[index]}. ${entry.options[index]}`).join('; ');

/** One person's questions, with what they answered, what was right, and why. */
function SetDetail({ questions, attempt }: { questions: PolicyQuizReviewQuestion[]; attempt: PolicyQuizReviewAttempt | null }) {
  return (
    <ol className="stack" style={{ paddingLeft: '1.2rem', margin: '.5rem 0 0' }}>
      {questions.map((entry, index) => (
        <li key={entry.question}>
          <strong>{entry.question}</strong> <span className="cell-sub">({KIND_LABEL[entry.type]})</span>
          {entry.type === 'TEXT' ? null : (
            <ul className="plain-list" style={{ margin: '.2rem 0 0' }}>
              {entry.options.map((option, optionIndex) => (
                <li key={option} className="small-text">{entry.correctIndexes.includes(optionIndex) ? '✓ ' : '• '}{entry.type === 'YES_NO' ? '' : `${POLICY_QUIZ_OPTION_LETTERS[optionIndex]}. `}{option}</li>
              ))}
            </ul>
          )}
          <div className="small-text">Right answer: {rightText(entry)}</div>
          {attempt ? <div className="small-text">Answered: {answerText(entry, attempt.answers[index])}</div> : null}
          <div className="cell-sub">{entry.explanation}</div>
        </li>
      ))}
    </ol>
  );
}

/** Under five seconds a question is faster than most people can read it; shown as a prompt to look closer, not as a finding. */
const isVeryFast = (set: PolicyQuizReviewSet): boolean => set.attempt?.durationSeconds != null && set.attempt.durationSeconds < set.questions.length * VERY_FAST_SECONDS_PER_QUESTION;

function SetRow({ set }: { set: PolicyQuizReviewSet }) {
  return (
    <details>
      <summary>
        {set.userName}{' '}
        {set.attempt
          ? <>· attempt {set.attempt.attemptNumber}: {set.attempt.correctCount} of {set.attempt.totalQuestions} ({set.attempt.percent}%) <StatusBadge tone={set.attempt.passed ? 'g' : 'a'}>{set.attempt.passed ? 'Passed' : 'Not passed'}</StatusBadge></>
          : <>· <span className="muted">not answered yet</span></>}{' '}
        <span className="cell-sub">{formatDate(set.createdAt)} · {set.questions.length} questions · {set.provider}</span>
      </summary>
      {set.audience ? <p className="cell-sub" style={{ margin: '.3rem 0 0' }}>Written for: {set.audience}</p> : null}
      {set.attempt ? <p className="cell-sub" style={{ margin: '.3rem 0 0' }}>Time taken: {formatDuration(set.attempt.durationSeconds)}{isVeryFast(set) ? ' (very quick for this many questions)' : ''}</p> : null}
      {set.attempt?.report ? <PolicyQuizReportCard report={set.attempt.report} /> : null}
      <SetDetail questions={set.questions} attempt={set.attempt} />
    </details>
  );
}

/**
 * For a manager: the questions AI wrote for each person who opened the quiz, with the right answers and what that
 * person chose. Each person gets their own set, so two people on the same policy see different questions.
 * Staff never get this, because it carries the answers.
 */
export function PolicyQuizReviewPanel({ documentId, refreshKey }: { documentId: string; refreshKey: number }) {
  const [review, setReview] = useState<PolicyQuizReview | null>(null);

  useEffect(() => {
    services.documents.quizReview(documentId).then(setReview).catch(() => setReview(null));
  }, [documentId, refreshKey]);

  if (!review) return null;
  if (!review.versions.length) return <div className="card"><h3>Policy quiz</h3><p className="muted" style={{ marginBottom: 0 }}>No quiz has been written yet. Each person gets their own set of questions when they reach the end of the policy and open the quiz.</p></div>;

  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>Policy quiz</h3>
      <div className="stack">
        {review.versions.map((version) => (
          <section key={version.versionId} aria-label={`Quiz for version ${version.versionLabel}`}>
            <strong>Version {version.versionLabel}{version.isCurrent ? ' (current)' : ''} · {version.sets.length} {version.sets.length === 1 ? 'set' : 'sets'} of questions</strong>
            <ul className="plain-list" style={{ margin: '.4rem 0 0' }}>
              {version.sets.map((set) => <li key={set.id}><SetRow set={set} /></li>)}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
