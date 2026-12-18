'use client';

import { useEffect, useState } from 'react';
import type { PolicyQuizReview, PolicyQuizReviewAttempt, PolicyQuizReviewQuestion } from '@growthplug-care/shared-types';
import { StatusBadge, formatDate } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';

/** One attempt, question by question: what the person chose, what was right, and why. */
function AttemptDetail({ questions, attempt }: { questions: PolicyQuizReviewQuestion[]; attempt: PolicyQuizReviewAttempt }) {
  return (
    <ol className="stack" style={{ paddingLeft: '1.2rem', margin: '.5rem 0 0' }}>
      {questions.map((entry, index) => {
        const chosen = attempt.answers[index];
        const right = chosen === entry.correctIndex;
        return (
          <li key={entry.question}>
            <strong>{entry.question}</strong>
            <div className="small-text">
              {right ? '✓ ' : '✗ '}Chose: {entry.options[chosen] ?? 'No answer'}
              {right ? '' : <> · <span className="muted">Right answer: {entry.options[entry.correctIndex]}</span></>}
            </div>
            {right ? null : <div className="cell-sub">{entry.explanation}</div>}
          </li>
        );
      })}
    </ol>
  );
}

/**
 * For a manager: the quiz written for each version of a policy, with the right answers, and every attempt made on it
 * with what each person chose. Staff never get this, because it carries the answers.
 */
export function PolicyQuizReviewPanel({ documentId, refreshKey }: { documentId: string; refreshKey: number }) {
  const [review, setReview] = useState<PolicyQuizReview | null>(null);

  useEffect(() => {
    services.documents.quizReview(documentId).then(setReview).catch(() => setReview(null));
  }, [documentId, refreshKey]);

  if (!review) return null;
  if (!review.versions.length) return <div className="card"><h3>Policy quiz</h3><p className="muted" style={{ marginBottom: 0 }}>No quiz has been written yet. It is written the first time someone reaches the end of the policy and opens the quiz.</p></div>;

  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>Policy quiz</h3>
      <div className="stack">
        {review.versions.map((version) => (
          <section key={version.versionId} aria-label={`Quiz for version ${version.versionLabel}`}>
            <div className="row between" style={{ flexWrap: 'wrap', gap: '.4rem' }}>
              <strong>Version {version.versionLabel}{version.isCurrent ? ' (current)' : ''}</strong>
              <span className="cell-sub">{version.questions.length} questions · written {formatDate(version.createdAt)} · {version.provider}</span>
            </div>
            <details style={{ marginTop: '.4rem' }}>
              <summary>Questions and right answers</summary>
              <ol className="stack" style={{ paddingLeft: '1.2rem', margin: '.5rem 0 0' }}>
                {version.questions.map((entry) => (
                  <li key={entry.question}>
                    <strong>{entry.question}</strong>
                    <ul className="plain-list" style={{ margin: '.2rem 0 0' }}>
                      {entry.options.map((option, optionIndex) => <li key={option} className="small-text">{optionIndex === entry.correctIndex ? '✓ ' : '• '}{option}</li>)}
                    </ul>
                    <div className="cell-sub">{entry.explanation}</div>
                  </li>
                ))}
              </ol>
            </details>
            <h4 style={{ margin: '.9rem 0 .3rem' }}>Attempts ({version.attempts.length})</h4>
            {!version.attempts.length ? <p className="muted small-text" style={{ margin: 0 }}>Nobody has taken this quiz yet.</p> : (
              <ul className="plain-list" style={{ margin: 0 }}>
                {version.attempts.map((attempt) => (
                  <li key={attempt.id}>
                    <details>
                      <summary>
                        {attempt.userName} · {attempt.correctCount} of {attempt.totalQuestions} ({attempt.percent}%) <StatusBadge tone={attempt.passed ? 'g' : 'a'}>{attempt.passed ? 'Passed' : 'Not passed'}</StatusBadge> <span className="cell-sub">{formatDate(attempt.takenAt)}</span>
                      </summary>
                      <AttemptDetail questions={version.questions} attempt={attempt} />
                    </details>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
