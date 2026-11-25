'use client';

import { useEffect, useState } from 'react';
import type { DocumentDownloadView } from '@growthplug-care/shared-types';
import { formatDateTime } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';

/** Who opened or downloaded the document, for its owner and people who export documents. */
export function DownloadHistoryPanel({ documentId }: { documentId: string }) {
  const [rows, setRows] = useState<DocumentDownloadView[] | null>(null);

  useEffect(() => {
    services.documents.downloads(documentId).then(setRows).catch(() => setRows(null));
  }, [documentId]);

  if (!rows) return null;
  return (
    <div className="card">
      <h3>Who has opened it</h3>
      {!rows.length ? <p className="muted" style={{ marginBottom: 0 }}>Nobody yet.</p> : (
        <ul className="timeline">{rows.slice(0, 50).map((row) => <li key={row.id}><time>{formatDateTime(row.createdAt)}</time><div><strong>{row.userName}</strong><div className="cell-sub">Version {row.versionLabel}</div></div></li>)}</ul>
      )}
    </div>
  );
}
