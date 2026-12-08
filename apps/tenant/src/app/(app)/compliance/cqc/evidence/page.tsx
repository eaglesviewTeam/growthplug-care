'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { EVIDENCE_GROUP_LABELS, EVIDENCE_GROUPS, PREVIEWABLE_MIME_TYPES, type EvidenceGroup, type EvidenceRegisterRow, type EvidenceRegisterStats } from '@growthplug-care/shared-types';
import { DataTable, KpiCard, ListToolbar, PageHeader, Paginator, StatusFrom, formatDate, toast, usePaginatedList } from '@growthplug-care/shared-ui';
import { AddEvidenceDialog } from '../../../../../components/compliance/AddEvidenceDialog';
import { CqcDomainBadges } from '../../../../../components/compliance/CqcDomainBadges';
import { EvidenceLinksDialog } from '../../../../../components/compliance/EvidenceLinksDialog';
import { EvidencePreviewDialog } from '../../../../../components/compliance/EvidencePreviewDialog';
import { CQC_DOMAIN_OPTIONS } from '../../../../../constants/cqc';
import { EVIDENCE_SOURCE_OPTIONS, EVIDENCE_STATUS_OPTIONS, EVIDENCE_STATUS_TONES, EVIDENCE_SUPPORT_LABELS } from '../../../../../constants/cqc-ui';
import { services } from '../../../../../lib/api';
import { downloadEvidence } from '../../../../../lib/download';
import { usePermission } from '../../../../../lib/usePermission';
import { messageOf } from '../../../../../lib/validation';
import { useAuthStore } from '../../../../../store/auth.store';
import { useCareHomeStore } from '../../../../../store/care-home.store';

const isPreviewable = (row: EvidenceRegisterRow) => !row.recordType && (PREVIEWABLE_MIME_TYPES as readonly string[]).includes(row.mimeType);

function EvidenceRegister() {
  const params = useSearchParams();
  const router = useRouter();
  const me = useAuthStore((state) => state.profile);
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const canAdd = usePermission('evidence:create');
  const canVerify = usePermission('evidence:verify');
  const evidenceId = params.get('evidenceId') ?? '';
  const initialGroup = params.get('group') ?? '';
  const [group, setGroup] = useState<EvidenceGroup | ''>((EVIDENCE_GROUPS as readonly string[]).includes(initialGroup) ? (initialGroup as EvidenceGroup) : '');
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', evidenceStatus: params.get('evidenceStatus') ?? '', source: '', domain: '' });
  const scope = { careHomeId: careHomeContext, group, evidenceId };
  const list = usePaginatedList<EvidenceRegisterRow>((query) => services.cqc.evidenceRegister(query), { ...filters, ...scope });
  const [stats, setStats] = useState<EvidenceRegisterStats | null>(null);
  const [adding, setAdding] = useState(false);
  const [managing, setManaging] = useState<EvidenceRegisterRow | null>(null);
  const [previewing, setPreviewing] = useState<EvidenceRegisterRow | null>(null);
  const [opened, setOpened] = useState(false);

  const loadStats = () => services.cqc.evidenceStats({ careHomeId: careHomeContext || undefined, group: group || undefined }).then(setStats).catch(() => undefined);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { loadStats(); }, [careHomeContext, group]);

  // A link from elsewhere names one piece of evidence: show it, and open its preview once.
  useEffect(() => {
    if (!evidenceId || opened || list.loading) return;
    const row = list.rows.find((entry) => entry.id === evidenceId);
    if (row && isPreviewable(row)) setPreviewing(row);
    setOpened(true);
  }, [evidenceId, opened, list.loading, list.rows]);

  const reload = () => { list.reload(); loadStats(); };
  const showStatus = (evidenceStatus: string) => setFilters((current) => ({ ...current, evidenceStatus: current.evidenceStatus === evidenceStatus ? '' : evidenceStatus }));
  const verify = async (row: EvidenceRegisterRow, status: 'VERIFIED' | 'REJECTED') => {
    try { await services.evidence.verify(row.id, status); toast(status === 'VERIFIED' ? 'Evidence verified.' : 'Evidence rejected.'); reload(); } catch (error) { toast(messageOf(error), 'error'); }
  };

  return (
    <>
      <PageHeader title="Evidence Management" subtitle="One register for the evidence behind inspections, audits and feedback. A single document can support several requirements, statements, KLOEs and regulations, and can be filed against several care homes." actions={canAdd ? <button type="button" className="btn primary" onClick={() => setAdding(true)}>＋ Add evidence</button> : null} />
      <div className="stack">
        <div className="seg" role="group" aria-label="Evidence for">
          <button type="button" className={group === '' ? 'on' : ''} aria-pressed={group === ''} onClick={() => setGroup('')}>All evidence</button>
          {EVIDENCE_GROUPS.map((entry) => <button key={entry} type="button" className={group === entry ? 'on' : ''} aria-pressed={group === entry} onClick={() => setGroup(entry)}>{EVIDENCE_GROUP_LABELS[entry]}</button>)}
        </div>

        {stats ? (
          <div className="grid kpis" aria-label="Evidence by status">
            <KpiCard label="All evidence" value={stats.total} onClick={() => setFilters((current) => ({ ...current, evidenceStatus: '' }))} />
            <KpiCard label="Verified" value={stats.verified} tone="g" onClick={() => showStatus('VERIFIED')} />
            <KpiCard label="Pending review" value={stats.pending} tone="a" onClick={() => showStatus('PENDING')} />
            <KpiCard label="Rejected" value={stats.rejected} tone="r" onClick={() => showStatus('REJECTED')} />
            <KpiCard label="Expired" value={stats.expired} tone="r" onClick={() => showStatus('EXPIRED')} />
            <KpiCard label="Expiring soon" value={stats.expiringSoon} tone="a" detail="Within 30 days" />
          </div>
        ) : null}

        {evidenceId ? (
          <div className="alert b">
            <span>Showing one piece of evidence.</span>
            <button type="button" className="btn small" onClick={() => router.replace('/compliance/cqc/evidence/')}>Show all evidence</button>
          </div>
        ) : null}

        <div className="card flush">
          <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search evidence…" filters={[
            { key: 'evidenceStatus', label: 'statuses', options: EVIDENCE_STATUS_OPTIONS },
            { key: 'source', label: 'sources', options: EVIDENCE_SOURCE_OPTIONS },
            { key: 'domain', label: 'key questions', options: CQC_DOMAIN_OPTIONS },
          ]} />
          {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
          <DataTable
            loading={list.loading}
            rows={list.rows}
            rowKey={(row) => row.id}
            emptyTitle="No evidence matches"
            emptyHint={canAdd ? 'Add evidence with the button above, or bring in an audit or policy.' : undefined}
            columns={[
              {
                key: 'title', header: 'Evidence',
                render: (row) => <>{isPreviewable(row) ? <button type="button" className="link-button cell-title" onClick={() => setPreviewing(row)}>{row.title}</button> : <div className="cell-title">{row.title}</div>}<div className="cell-sub">{row.category ?? 'Evidence'} · {row.careHomeName ?? 'Organisation-wide'} · {EVIDENCE_GROUP_LABELS[row.group]}</div></>,
              },
              { key: 'source', header: 'Source', render: (row) => row.source },
              { key: 'links', header: 'Linked to', render: (row) => (row.links.length ? <div className="stack" style={{ gap: '.15rem' }}>{row.links.slice(0, 3).map((link) => <span key={link.id} className="small-text"><span className="muted">{EVIDENCE_SUPPORT_LABELS[link.entityType] ?? link.entityType}:</span> {link.label}</span>)}{row.links.length > 3 ? <span className="cell-sub">and {row.links.length - 3} more</span> : null}</div> : <span className="muted">Not linked yet</span>) },
              { key: 'domains', header: 'Key questions', render: (row) => <CqcDomainBadges domains={row.domains} /> },
              { key: 'status', header: 'Status', render: (row) => <><StatusFrom map={EVIDENCE_STATUS_TONES} value={row.status} />{row.expiryDate ? <div className="cell-sub">{row.status === 'EXPIRED' ? 'Expired' : 'Review by'} {formatDate(row.expiryDate)}</div> : null}{row.verifiedByName ? <div className="cell-sub">Verified by {row.verifiedByName}</div> : null}</> },
              {
                key: 'actions', header: '',
                render: (row) => (
                  <div className="row" onClick={(event) => event.stopPropagation()} style={{ justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                    {row.status === 'PENDING' && canVerify && row.uploadedByName !== me?.displayName ? <><button type="button" className="btn small primary" onClick={() => verify(row, 'VERIFIED')}>Verify</button><button type="button" className="btn small" onClick={() => verify(row, 'REJECTED')}>Reject</button></> : null}
                    {isPreviewable(row) ? <button type="button" className="btn small" onClick={() => setPreviewing(row)}>Preview</button> : null}
                    {canAdd ? <button type="button" className="btn small" onClick={() => setManaging(row)}>Links</button> : null}
                    {!row.recordType ? <button type="button" className="btn small" onClick={() => downloadEvidence(row.id, row.fileName).catch((error) => toast(messageOf(error), 'error'))}>Download</button> : null}
                  </div>
                ),
              },
            ]}
          />
          <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
        </div>
      </div>

      <AddEvidenceDialog open={adding} defaultCareHomeId={careHomeContext} onClose={() => setAdding(false)} onAdded={reload} />
      <EvidenceLinksDialog evidence={managing} onClose={() => setManaging(null)} onChanged={(row) => { setManaging(row); list.reload(); }} />
      <EvidencePreviewDialog evidence={previewing} onClose={() => setPreviewing(null)} />
    </>
  );
}

export default function EvidencePage() {
  return <Suspense fallback={null}><EvidenceRegister /></Suspense>;
}
