import { useEffect, useState } from 'react';
import type { TrainingRecordView } from '@growthplug-care/shared-types';
import { formatDate } from '@growthplug-care/shared-ui';
import { PolicyBadge, metalForScore } from '../documents/PolicyBadge';
import { services } from '../../lib/api';

const METAL_WORDS = { gold: 'Gold', silver: 'Silver', bronze: 'Bronze' } as const;

/** The score that decides the metal. Training with no score counts as completed in full. */
const scoreOf = (record: TrainingRecordView) => record.score ?? 100;

/** Newest first, one per course, and only completions that are still in date. */
export function currentCompletions(records: TrainingRecordView[], now = new Date()): TrainingRecordView[] {
  const newest = new Map<string, TrainingRecordView>();
  for (const record of [...records].sort((first, second) => second.completedAt.localeCompare(first.completedAt))) {
    if (!newest.has(record.courseId)) newest.set(record.courseId, record);
  }
  return [...newest.values()].filter((record) => !record.expiresAt || new Date(record.expiresAt) > now);
}

/** A medal for each course the person has completed and that is still in date. It is lost when the training expires. */
export function TrainingBadgesCard({ records }: { records: TrainingRecordView[] }) {
  const earned = currentCompletions(records);
  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>My training badges</h3>
      {!earned.length ? <p className="muted" style={{ marginBottom: 0 }}>Complete a course to earn a badge. It stays while the training is in date.</p> : (
        <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '.8rem', gridTemplateColumns: 'repeat(auto-fill, minmax(min(260px, 100%), 1fr))' }}>
          {earned.map((record) => (
            <li key={record.id} className="row" style={{ gap: '.7rem', alignItems: 'center' }}>
              <PolicyBadge kind="training" percent={scoreOf(record)} unscored={record.score === null} title={record.courseName} />
              <div style={{ minWidth: 0 }}>
                <strong style={{ overflowWrap: 'anywhere' }}>{record.courseName}</strong>
                <div className="cell-sub">{METAL_WORDS[metalForScore(scoreOf(record))]} · {record.score === null ? 'Completed' : `${record.score}%`} · {formatDate(record.completedAt)}{record.expiresAt ? ` · valid until ${formatDate(record.expiresAt)}` : ''}</div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The same card for the profile page: it loads this person's training itself and stays out of the way when it cannot. */
export function MyTrainingBadgesCard() {
  const [records, setRecords] = useState<TrainingRecordView[] | null>(null);
  useEffect(() => {
    services.workforce.me().then((result) => setRecords(result.records)).catch(() => setRecords(null));
  }, []);
  return records ? <TrainingBadgesCard records={records} /> : null;
}
