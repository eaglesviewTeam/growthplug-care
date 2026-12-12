'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { CareFormHistory } from '@growthplug-care/shared-types';
import { formatDate, formatDateTime } from '@growthplug-care/shared-ui';
import { services } from '../../../lib/api';

/** When the form was made and by whom, how it has changed, and who has filled it in. */
export function FormHistoryCard({ formId, refreshKey }: { formId: string; refreshKey: number }) {
  const [history, setHistory] = useState<CareFormHistory | null>(null);
  useEffect(() => {
    services.careForms.history(formId).then(setHistory).catch(() => setHistory(null));
  }, [formId, refreshKey]);
  if (!history) return null;
  return (
    <div className="card stack" style={{ marginTop: '1rem' }}>
      <h3 style={{ margin: 0 }}>History</h3>
      <p style={{ margin: 0 }}>Created {formatDate(history.createdAt)}{history.createdByName ? ` by ${history.createdByName}` : ''}. {history.publishedAt ? `Version ${history.currentVersion} published ${formatDate(history.publishedAt)}${history.publishedByName ? ` by ${history.publishedByName}` : ''}.` : 'Not published yet.'}</p>
      <h4 style={{ margin: 0 }}>Versions in use</h4>
      {history.versions.length ? (
        <ul className="timeline">{history.versions.map((entry) => <li key={entry.version}><time>{formatDate(entry.firstUsedAt)}</time><div>Version {entry.version}: filled in {entry.fills} time{entry.fills === 1 ? '' : 's'}</div></li>)}</ul>
      ) : <p className="muted small-text" style={{ margin: 0 }}>Nobody has filled it in yet.</p>}
      <h4 style={{ margin: 0 }}>Changes</h4>
      {history.changes.length ? (
        <ul className="timeline">{history.changes.map((entry, index) => <li key={index}><time>{formatDateTime(entry.at)}</time><div>{entry.action.replace('care.form.', '').replace(/_/g, ' ')}{entry.byName ? ` by ${entry.byName}` : ''}</div></li>)}</ul>
      ) : <p className="muted small-text" style={{ margin: 0 }}>No changes recorded.</p>}
      <h4 style={{ margin: 0 }}>Who has filled it in</h4>
      {history.fills.length ? (
        <ul className="timeline">{history.fills.map((entry) => <li key={entry.id}><time>{formatDateTime(entry.submittedAt)}</time><div><Link href={`/care/responses/?id=${entry.id}`}>{entry.residentName}</Link> · version {entry.version} · {entry.submittedByName} · {entry.status.toLowerCase()}</div></li>)}</ul>
      ) : <p className="muted small-text" style={{ margin: 0 }}>Nobody yet.</p>}
    </div>
  );
}
