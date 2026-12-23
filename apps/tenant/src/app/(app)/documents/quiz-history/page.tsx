'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { PolicyQuizHistoryEntry } from '@growthplug-care/shared-types';
import { PageHeader, StatusBadge, formatDateTime } from '@growthplug-care/shared-ui';
import { PolicyQuizReportCard } from '../../../../components/documents/PolicyQuizReportCard';
import { formatDuration } from '../../../../lib/format-duration';
import { services } from '../../../../lib/api';
import { messageOf } from '../../../../lib/validation';

/** Every policy quiz the person has taken: the score, the time, what they got wrong and what to read again. */
export default function QuizHistoryPage() {
  const [entries, setEntries] = useState<PolicyQuizHistoryEntry[] | null>(null);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    services.documents.mine.quizHistory().then(setEntries).catch((error) => setProblem(messageOf(error)));
  }, []);

  return (
    <>
      <PageHeader title="My quiz history" subtitle="Every policy quiz you have taken, with your score, what you missed and what to read again." actions={<Link href="/documents/acknowledgements/" className="btn">Policies for me to read</Link>} />
      {problem ? <div className="alert r" role="alert">{problem}</div> : null}
      {!entries && !problem ? <div className="stack" aria-busy="true"><div className="skeleton" style={{ height: 70 }} /><div className="skeleton" style={{ height: 70 }} /></div> : null}
      {entries && !entries.length ? <div className="card empty"><strong>No quizzes yet</strong><p>After you read a policy to the end, the quiz opens. Each try is kept here.</p></div> : null}
      <ul className="plain-list stack">
        {entries?.map((entry) => (
          <li key={entry.id} className="card">
            <details>
              <summary style={{ cursor: 'pointer', minHeight: 44 }}>
                <strong>{entry.documentTitle}</strong> <span className="cell-sub">version {entry.versionLabel} · try {entry.attemptNumber} · {formatDateTime(entry.takenAt)}</span>
                <div>
                  {entry.correctCount} of {entry.totalQuestions} ({entry.percent}%){' '}
                  <StatusBadge tone={entry.passed ? 'g' : 'a'}>{entry.passed ? 'Passed' : `Not passed (${entry.passPercent}% needed)`}</StatusBadge>{' '}
                  <span className="cell-sub">Time taken: {formatDuration(entry.durationSeconds)}</span>
                </div>
              </summary>
              {entry.report ? <PolicyQuizReportCard report={entry.report} /> : null}
              {entry.misses.length ? (
                <>
                  <h3 style={{ marginBottom: '.2rem' }}>What you got wrong</h3>
                  <ol className="stack" style={{ paddingLeft: '1.2rem', margin: 0 }}>
                    {entry.misses.map((miss) => <li key={miss.question}><strong>{miss.question}</strong><div className="small-text">You answered: {miss.yourAnswer}</div>{miss.explanation ? <div className="cell-sub">{miss.explanation}</div> : null}</li>)}
                  </ol>
                </>
              ) : <p className="muted">You answered every question right.</p>}
            </details>
          </li>
        ))}
      </ul>
    </>
  );
}
