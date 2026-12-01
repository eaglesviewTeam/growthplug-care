'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import type { EvidenceRegisterRow, LinkableRecord } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, ModalDialog, MultiSelectField, PageHeader, Paginator, SelectField, StatusFrom, TextAreaField, TextField, formatDate, toast, usePaginatedList } from '@growthplug-care/shared-ui';
import { CqcDomainBadges } from '../../../../../components/compliance/CqcDomainBadges';
import { EvidenceSupportFields, NO_SUPPORT, supportToLinks, type EvidenceSupport } from '../../../../../components/compliance/EvidenceSupportFields';
import { CQC_DOMAIN_OPTIONS } from '../../../../../constants/cqc';
import { EVIDENCE_STATUS_TONES, EVIDENCE_SUPPORT_LABELS } from '../../../../../constants/cqc-ui';
import { services } from '../../../../../lib/api';
import { downloadEvidence } from '../../../../../lib/download';
import { usePermission } from '../../../../../lib/usePermission';
import { messageOf } from '../../../../../lib/validation';
import { useAuthStore } from '../../../../../store/auth.store';
import { useCareHomeStore } from '../../../../../store/care-home.store';

const SOURCES = ['Upload', 'Policies', 'Audits', 'Training', 'Inspection', 'Other'].map((value) => ({ value, label: value }));
const STATUS_OPTIONS = Object.entries(EVIDENCE_STATUS_TONES).map(([value, entry]) => ({ value, label: entry.label }));
const blank = { title: '', category: '', careHomeId: '', source: 'Upload', domains: [] as string[], evidenceDate: '', expiryDate: '', description: '' };

function EvidenceRegister() {
  const params = useSearchParams();
  const me = useAuthStore((state) => state.profile);
  const homes = useCareHomeStore((state) => state.homes);
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const canAdd = usePermission('evidence:create');
  const canVerify = usePermission('evidence:verify');
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', evidenceStatus: params.get('evidenceStatus') ?? '', source: '', domain: '' });
  const list = usePaginatedList<EvidenceRegisterRow>((query) => services.cqc.evidenceRegister(query), { ...filters, careHomeId: careHomeContext });
  const [adding, setAdding] = useState(false);
  const [mode, setMode] = useState<'upload' | 'record'>('upload');
  const [form, setForm] = useState(blank);
  const [file, setFile] = useState<File | null>(null);
  const [support, setSupport] = useState<EvidenceSupport>(NO_SUPPORT);
  const [records, setRecords] = useState<LinkableRecord[]>([]);
  const [recordKey, setRecordKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [managing, setManaging] = useState<EvidenceRegisterRow | null>(null);
  const [extra, setExtra] = useState<EvidenceSupport>(NO_SUPPORT);

  useEffect(() => { if (adding && mode === 'record') services.cqc.linkableRecords().then(setRecords).catch(() => undefined); }, [adding, mode]);

  const openAdd = () => { setForm({ ...blank, careHomeId: careHomeContext }); setFile(null); setSupport(NO_SUPPORT); setRecordKey(''); setMode('upload'); setAdding(true); };

  async function add() {
    setBusy(true);
    try {
      const links = supportToLinks(support);
      if (mode === 'record') {
        const record = records.find((entry) => `${entry.recordType}:${entry.recordId}` === recordKey);
        if (!record) throw new Error('Choose the record to use as evidence.');
        await services.cqc.evidenceFromRecord({ recordType: record.recordType, recordId: record.recordId, domains: form.domains, links });
      } else {
        if (!file) throw new Error('Choose a file to upload.');
        if (form.title.trim().length < 2) throw new Error('Give the evidence a title.');
        const body = new FormData();
        body.append('file', file);
        for (const [key, value] of Object.entries({ title: form.title, category: form.category, careHomeId: form.careHomeId, source: form.source, domains: form.domains.join(','), evidenceDate: form.evidenceDate, expiryDate: form.expiryDate, description: form.description })) if (value) body.append(key, value);
        const created = await services.evidence.upload(body);
        if (links.length) await services.cqc.addEvidenceLinks(created.id, links);
      }
      toast('Evidence added.');
      setAdding(false);
      list.reload();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  const verify = async (row: EvidenceRegisterRow, status: 'VERIFIED' | 'REJECTED') => {
    try { await services.evidence.verify(row.id, status); toast(status === 'VERIFIED' ? 'Evidence verified.' : 'Evidence rejected.'); list.reload(); } catch (error) { toast(messageOf(error), 'error'); }
  };
  const addLinks = async () => {
    if (!managing) return;
    try { await services.cqc.addEvidenceLinks(managing.id, supportToLinks(extra)); setExtra(NO_SUPPORT); toast('Links added.'); const refreshed = await services.cqc.evidenceRegister({ search: managing.title, limit: 20 }); setManaging(refreshed.data.find((row) => row.id === managing.id) ?? managing); list.reload(); } catch (error) { toast(messageOf(error), 'error'); }
  };
  const removeLink = async (linkId: string) => {
    if (!managing) return;
    try { await services.cqc.removeEvidenceLink(managing.id, linkId); setManaging({ ...managing, links: managing.links.filter((link) => link.id !== linkId) }); list.reload(); } catch (error) { toast(messageOf(error), 'error'); }
  };

  const recordOptions = records.filter((entry) => !entry.alreadyEvidence).map((entry) => ({ value: `${entry.recordType}:${entry.recordId}`, label: `${entry.reference} · ${entry.title}`, hint: entry.source }));
  return (
    <>
      <PageHeader title="Evidence Management" subtitle="One register for the evidence that shows you meet each requirement. A single record can support several requirements, statements, KLOEs and regulations." actions={canAdd ? <button type="button" className="btn primary" onClick={openAdd}>＋ Add evidence</button> : null} />
      <div className="card flush">
        <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search evidence…" filters={[
          { key: 'evidenceStatus', label: 'statuses', options: STATUS_OPTIONS },
          { key: 'source', label: 'sources', options: SOURCES },
          { key: 'domain', label: 'CQC domains', options: CQC_DOMAIN_OPTIONS },
        ]} />
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          emptyTitle="No evidence matches"
          emptyHint={canAdd ? 'Add evidence with the button above, or bring in an audit or policy.' : undefined}
          columns={[
            { key: 'title', header: 'Evidence', render: (row) => <><div className="cell-title">{row.title}</div><div className="cell-sub">{row.category ?? 'Evidence'} · {row.careHomeName ?? 'Organisation-wide'}</div></> },
            { key: 'source', header: 'Source', render: (row) => row.source },
            { key: 'links', header: 'Linked to', render: (row) => (row.links.length ? <div className="stack" style={{ gap: '.15rem' }}>{row.links.slice(0, 3).map((link) => <span key={link.id} className="small-text"><span className="muted">{EVIDENCE_SUPPORT_LABELS[link.entityType]}:</span> {link.label}</span>)}{row.links.length > 3 ? <span className="cell-sub">and {row.links.length - 3} more</span> : null}</div> : <span className="muted">Not linked yet</span>) },
            { key: 'domains', header: 'CQC domain', render: (row) => <CqcDomainBadges domains={row.domains} /> },
            { key: 'status', header: 'Status', render: (row) => <><StatusFrom map={EVIDENCE_STATUS_TONES} value={row.status} />{row.expiryDate ? <div className="cell-sub">{row.status === 'EXPIRED' ? 'Expired' : 'Review by'} {formatDate(row.expiryDate)}</div> : null}{row.verifiedByName ? <div className="cell-sub">Verified by {row.verifiedByName}</div> : null}</> },
            {
              key: 'actions', header: '',
              render: (row) => (
                <div className="row" onClick={(event) => event.stopPropagation()} style={{ justifyContent: 'flex-end' }}>
                  {row.status === 'PENDING' && canVerify && row.uploadedByName !== me?.displayName ? <><button type="button" className="btn small primary" onClick={() => verify(row, 'VERIFIED')}>Verify</button><button type="button" className="btn small" onClick={() => verify(row, 'REJECTED')}>Reject</button></> : null}
                  {canAdd ? <button type="button" className="btn small" onClick={() => { setExtra(NO_SUPPORT); setManaging(row); }}>Links</button> : null}
                  {!row.recordType ? <button type="button" className="btn small" onClick={() => downloadEvidence(row.id, row.fileName).catch((error) => toast(messageOf(error), 'error'))}>Download</button> : null}
                </div>
              ),
            },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>

      <ModalDialog open={adding} title="Add evidence" onClose={() => !busy && setAdding(false)} footer={<><button type="button" className="btn" onClick={() => setAdding(false)} disabled={busy}>Cancel</button><button type="button" className="btn primary" onClick={add} disabled={busy}>{busy ? 'Adding…' : 'Add evidence'}</button></>}>
        <SelectField label="Where is it from?" value={mode} onChange={(value) => setMode(value as 'upload' | 'record')} options={[{ value: 'upload', label: 'Upload a document' }, { value: 'record', label: 'Use an existing audit or policy' }]} />
        {mode === 'upload' ? (
          <>
            <div className="field"><label htmlFor="evidence-file">Document *</label><input id="evidence-file" type="file" onChange={(event) => setFile(event.target.files?.[0] ?? null)} /></div>
            <TextField label="Evidence title" value={form.title} onChange={(value) => setForm({ ...form, title: value })} required />
            <div className="form-grid">
              <TextField label="Evidence type" value={form.category} onChange={(value) => setForm({ ...form, category: value })} placeholder="e.g. Training records" />
              <SelectField label="Evidence source" value={form.source} onChange={(value) => setForm({ ...form, source: value })} options={SOURCES} />
              <SelectField label="Care home" value={form.careHomeId} onChange={(value) => setForm({ ...form, careHomeId: value })} placeholder="Choose…" options={homes.map((home) => ({ value: home.id, label: home.name }))} />
              <TextField label="Date created" type="date" value={form.evidenceDate} onChange={(value) => setForm({ ...form, evidenceDate: value })} />
              <TextField label="Review or expiry date" type="date" value={form.expiryDate} onChange={(value) => setForm({ ...form, expiryDate: value })} />
            </div>
            <TextAreaField label="Description" value={form.description} onChange={(value) => setForm({ ...form, description: value })} rows={2} />
          </>
        ) : (
          <MultiSelectFieldSingle options={recordOptions} value={recordKey} onChange={setRecordKey} />
        )}
        <MultiSelectField label="Related domains" options={CQC_DOMAIN_OPTIONS} value={form.domains} onChange={(domains) => setForm({ ...form, domains })} placeholder="Select domains" />
        <EvidenceSupportFields value={support} onChange={setSupport} />
        <p className="muted small-text">New evidence starts as pending. Someone other than you verifies it before it counts towards an assessment.</p>
      </ModalDialog>

      <ModalDialog open={!!managing} title={`Links for “${managing?.title ?? ''}”`} onClose={() => setManaging(null)} footer={<><button type="button" className="btn" onClick={() => setManaging(null)}>Close</button><button type="button" className="btn primary" onClick={addLinks} disabled={!supportToLinks(extra).length}>Add the chosen links</button></>}>
        {managing?.links.length ? <ul className="timeline">{managing.links.map((link) => <li key={link.id}><span><span className="muted">{EVIDENCE_SUPPORT_LABELS[link.entityType]}:</span> {link.label}</span><button type="button" className="btn small" style={{ marginLeft: 'auto' }} onClick={() => removeLink(link.id)} aria-label={`Remove link to ${link.label}`}>Remove</button></li>)}</ul> : <p className="muted">Not linked to anything yet.</p>}
        <EvidenceSupportFields value={extra} onChange={setExtra} />
      </ModalDialog>
    </>
  );
}

/** A one-choice list of records to bring in; the records come from audits and policies. */
function MultiSelectFieldSingle({ options, value, onChange }: { options: Array<{ value: string; label: string; hint?: string }>; value: string; onChange: (value: string) => void }) {
  return <SelectField label="Record" value={value} onChange={onChange} placeholder={options.length ? 'Choose…' : 'Nothing to bring in'} options={options.map((option) => ({ value: option.value, label: `${option.label} (${option.hint})` }))} hint="Approved audits, published policies, closed incidents, resolved complaints and training courses that are not in the register yet." required />;
}

export default function EvidencePage() {
  return <Suspense fallback={null}><EvidenceRegister /></Suspense>;
}
