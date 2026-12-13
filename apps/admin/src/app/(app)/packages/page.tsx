'use client';

import { useEffect, useState } from 'react';
import { MODULE_KEYS, type PlatformPackageView } from '@growthplug-care/shared-types';
import { PageHeader, humanise } from '@growthplug-care/shared-ui';
import { services } from '../../../lib/api';

export default function PackagesPage() {
  const [packages, setPackages] = useState<PlatformPackageView[] | null>(null);
  useEffect(() => {
    services.platform.packages().then(setPackages).catch(() => setPackages([]));
  }, []);
  return (
    <>
      <PageHeader title="Packages" subtitle="What each subscription switches on, and how many organisations use it." />
      <div className="grid three">
        {(packages ?? []).map((item) => (
          <div key={item.key} className="card">
            <h3>{humanise(item.key)}</h3>
            <p className="muted">{item.organisations} organisation{item.organisations === 1 ? '' : 's'}</p>
            <ul className="plain-list">
              {MODULE_KEYS.map((module) => (
                <li key={module} className={item.modules.includes(module) ? '' : 'muted'}>{item.modules.includes(module) ? '✓' : '–'} {humanise(module)}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </>
  );
}
