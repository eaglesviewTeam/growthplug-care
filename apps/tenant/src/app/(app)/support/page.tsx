'use client';

import { useEffect, useState } from 'react';
import { SUPPORT_RESOURCE_KIND_LABELS, type SupportResourceView } from '@growthplug-care/shared-types';
import { PageHeader, StatusBadge } from '@growthplug-care/shared-ui';
import { services } from '../../../lib/api';

/** Links and documents the GrowthPlug team keeps up to date for everyone, such as the CQC's guide to the regulations. */
export default function SupportPage() {
  const [items, setItems] = useState<SupportResourceView[] | null>(null);
  const [problem, setProblem] = useState(false);

  useEffect(() => {
    services.platformContent.supportResources().then(setItems).catch(() => setProblem(true));
  }, []);

  return (
    <>
      <PageHeader title="Support" subtitle="Guidance and documents worth keeping close, kept up to date for you. Regulations change, so check here first." />
      {problem ? <div className="alert r" role="alert">The support links could not be loaded. Try again shortly.</div> : null}
      {!items && !problem ? <div className="skeleton" style={{ height: 140 }} aria-busy="true" /> : null}
      {items && !items.length ? <div className="card empty"><strong>Nothing here yet</strong></div> : null}
      <ul className="plain-list stack">
        {items?.map((item) => (
          <li key={item.id} className="card">
            <div className="row" style={{ gap: '.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <a href={item.url} target="_blank" rel="noopener noreferrer" style={{ fontWeight: 700 }}>{item.title}</a>
              <StatusBadge tone="n">{SUPPORT_RESOURCE_KIND_LABELS[item.kind]}</StatusBadge>
            </div>
            {item.description ? <p style={{ marginBottom: 0 }}>{item.description}</p> : null}
            <div className="cell-sub">Opens in a new tab</div>
          </li>
        ))}
      </ul>
    </>
  );
}
