'use client';

import { useEffect, useState } from 'react';
import type { MyAcknowledgementView } from '@growthplug-care/shared-types';
import { formatDate } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';
import { PolicyBadge, metalForScore } from './PolicyBadge';

const METAL_WORDS = { gold: 'Gold', silver: 'Silver', bronze: 'Bronze' } as const;

/** The policies this person has read and shown they understood, as medals on their profile. */
export function PolicyBadgesCard() {
  const [earned, setEarned] = useState<MyAcknowledgementView[] | null>(null);
  useEffect(() => {
    services.documents.mine.list({ status: 'ACKNOWLEDGED', limit: 100 }).then((result) => setEarned(result.data.filter((item) => item.quizPassedAt))).catch(() => setEarned([]));
  }, []);
  if (earned === null) return null;

  return (
    <div className="card" style={{ marginBottom: '1rem' }}>
      <h3 style={{ marginTop: 0 }}>My policy badges</h3>
      {!earned.length ? <p className="muted" style={{ marginBottom: 0 }}>Read a policy to the end and pass its quiz to earn a badge.</p> : (
        <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '.8rem', gridTemplateColumns: 'repeat(auto-fill, minmax(min(260px, 100%), 1fr))' }}>
          {earned.map((item) => (
            <li key={item.id} className="row" style={{ gap: '.7rem', alignItems: 'center' }}>
              <PolicyBadge percent={item.quizBestPercent ?? 0} title={item.title} />
              <div style={{ minWidth: 0 }}>
                <strong style={{ overflowWrap: 'anywhere' }}>{item.title}</strong>
                <div className="cell-sub">{METAL_WORDS[metalForScore(item.quizBestPercent ?? 0)]} · {item.quizBestPercent}% · {formatDate(item.quizPassedAt as string)}</div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
