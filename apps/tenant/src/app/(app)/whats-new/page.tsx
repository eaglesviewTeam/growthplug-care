'use client';

import { useEffect, useState } from 'react';
import { ANNOUNCEMENT_CATEGORY_LABELS, type WhatsNewView } from '@growthplug-care/shared-types';
import { PageHeader, StatusBadge, formatDate } from '@growthplug-care/shared-ui';
import { services } from '../../../lib/api';

/** New features and changes, written by the GrowthPlug team for every organisation. Opening the page marks them read. */
export default function WhatsNewPage() {
  const [view, setView] = useState<WhatsNewView | null>(null);
  const [problem, setProblem] = useState(false);

  useEffect(() => {
    // Keep the dots on the entries that were new when the page opened; only afterwards is everything marked read.
    services.platformContent.whatsNew().then((result) => { setView(result); if (result.unreadCount) void services.platformContent.markWhatsNewSeen().catch(() => undefined); }).catch(() => setProblem(true));
  }, []);

  return (
    <>
      <PageHeader title="What’s new" subtitle="New features and improvements to GrowthPlug Care." />
      {problem ? <div className="alert r" role="alert">What’s new could not be loaded. Try again shortly.</div> : null}
      {!view && !problem ? <div className="skeleton" style={{ height: 140 }} aria-busy="true" /> : null}
      {view && !view.entries.length ? <div className="card empty"><strong>Nothing new yet</strong><p>When we release something new, you will see it here.</p></div> : null}
      <ul className="plain-list stack">
        {view?.entries.map((entry) => (
          <li key={entry.id} className="card">
            <div className="row" style={{ gap: '.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <strong>{entry.title}</strong>
              <StatusBadge tone="b">{ANNOUNCEMENT_CATEGORY_LABELS[entry.category]}</StatusBadge>
              {entry.isUnread ? <StatusBadge tone="g">New</StatusBadge> : null}
              <span className="cell-sub">{entry.publishedAt ? formatDate(entry.publishedAt) : ''}</span>
            </div>
            <p style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>{entry.body}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
