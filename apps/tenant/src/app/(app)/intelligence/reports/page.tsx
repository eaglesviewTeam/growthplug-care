'use client';

import { useEffect, useState } from 'react';
import type { IntelligenceCapabilities, ManagementReportCatalogueItem, ManagementReportDraft } from '@growthplug-care/shared-types';
import { PageHeader, SelectField, toast } from '@growthplug-care/shared-ui';
import { IntelligenceTabs } from '../../../../components/intelligence/IntelligenceTabs';
import { ReportView } from '../../../../components/intelligence/ReportView';
import { REPORT_PERIOD_OPTIONS } from '../../../../constants/intelligence';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';
import { messageOf } from '../../../../lib/validation';
import { useCareHomeStore } from '../../../../store/care-home.store';

/** Management reports written from the figures you can see. The figures are computed first, then worded. */
export default function ManagementReportsPage() {
  const canView = usePermission('insight:view');
  const homes = useCareHomeStore((state) => state.homes);
  const contextHome = useCareHomeStore((state) => state.careHomeId);
  const [catalogue, setCatalogue] = useState<ManagementReportCatalogueItem[]>([]);
  const [capabilities, setCapabilities] = useState<IntelligenceCapabilities | null>(null);
  const [reportKey, setReportKey] = useState('monthly-management');
  const [period, setPeriod] = useState('last-30-days');
  const [careHomeId, setCareHomeId] = useState(contextHome);
  const [draft, setDraft] = useState<ManagementReportDraft | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!canView) return;
    services.intelligence.reports.catalogue().then(setCatalogue).catch((error) => toast(messageOf(error), 'error'));
    services.intelligence.capabilities().then(setCapabilities).catch(() => undefined);
  }, [canView]);

  if (!canView) return <div className="card empty"><strong>You do not have permission to draft management reports.</strong></div>;

  const available = catalogue.filter((item) => item.available);
  const remaining = draft?.remainingToday ?? capabilities?.remainingReportsToday;

  async function generate() {
    setBusy(true);
    try {
      const result = await services.intelligence.reports.draft({ reportKey: reportKey as never, period: period as never, ...(careHomeId ? { careHomeId } : {}) });
      setDraft(result);
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Management reports" subtitle="Pick a report, a care home and a period. You get a draft to read, copy or print. Nothing is saved." />
      <IntelligenceTabs />
      <div className="card">
        <div className="grid two">
          <SelectField label="Report" value={reportKey} onChange={setReportKey} options={available.map((item) => ({ value: item.key, label: item.title }))} hint={catalogue.find((item) => item.key === reportKey)?.description} />
          <SelectField label="Period" value={period} onChange={setPeriod} options={REPORT_PERIOD_OPTIONS} />
          <SelectField label="Care home" value={careHomeId} onChange={setCareHomeId} placeholder="All the homes I can see" options={homes.map((home) => ({ value: home.id, label: home.name }))} />
        </div>
        <div className="row" style={{ gap: '.75rem', alignItems: 'center', flexWrap: 'wrap', marginTop: '1rem' }}>
          <button type="button" className="btn primary" onClick={generate} disabled={busy || !available.length}>{busy ? 'Drafting…' : 'Draft the report'}</button>
          {remaining !== undefined ? <span className="cell-sub">{remaining} draft{remaining === 1 ? '' : 's'} left today</span> : null}
        </div>
        {!available.length && catalogue.length ? <p className="cell-sub">You do not have access to the figures any of these reports use.</p> : null}
      </div>
      {draft ? <div style={{ marginTop: '1rem' }}><ReportView draft={draft} /></div> : null}
    </>
  );
}
