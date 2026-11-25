'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { REPORT_GROUPS, type ReportDefinitionView } from '@growthplug-care/shared-types';
import { PageHeader } from '@growthplug-care/shared-ui';
import { REPORT_GROUP_INTRO } from '../../../constants/reports';
import type { ReportCatalogueSection } from '../../../interfaces/report.interface';
import { services } from '../../../lib/api';
import { messageOf } from '../../../lib/validation';

export default function ReportsPage() {
  const [reports, setReports] = useState<ReportDefinitionView[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    services.reports.catalogue().then(setReports).catch((failure) => setError(messageOf(failure)));
  }, []);

  const sections = useMemo<ReportCatalogueSection[]>(
    () => REPORT_GROUPS.map((group) => ({ group, reports: (reports ?? []).filter((report) => report.group === group) })).filter((section) => section.reports.length),
    [reports],
  );

  return (
    <>
      <PageHeader title="Reports & analytics" subtitle="Choose a report, narrow it down, then read it here or download it." />
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      {reports === null && !error ? <div className="stack" aria-busy="true">{[0, 1, 2].map((index) => <div key={index} className="skeleton" style={{ height: 96 }} />)}</div> : null}
      {reports && !sections.length ? <div className="empty"><strong>No reports available</strong><div>You do not have access to any report data yet.</div></div> : null}
      <div className="stack" style={{ gap: '1.5rem' }}>
        {sections.map((section) => (
          <section key={section.group} aria-labelledby={`group-${section.group}`}>
            <h2 id={`group-${section.group}`} style={{ marginBottom: '.25rem' }}>{section.group}</h2>
            <p className="muted" style={{ marginTop: 0 }}>{REPORT_GROUP_INTRO[section.group as keyof typeof REPORT_GROUP_INTRO]}</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))', gap: '.75rem' }}>
              {section.reports.map((report) => (
                <Link key={report.key} href={`/reports/run/?key=${report.key}`} className="card" style={{ display: 'block', minHeight: 44, textDecoration: 'none', color: 'inherit' }}>
                  <strong>{report.title}</strong>
                  <div className="muted" style={{ marginTop: '.35rem' }}>{report.description}</div>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
