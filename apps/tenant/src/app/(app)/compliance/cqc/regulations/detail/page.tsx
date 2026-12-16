'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import type { RegulationDetail } from '@growthplug-care/shared-types';
import { ConfirmDialog, ModalDialog, MultiSelectField, PageHeader, StatusBadge, TextAreaField, TextField, formatDate, toast } from '@growthplug-care/shared-ui';
import { CqcDomainBadges } from '../../../../../../components/compliance/CqcDomainBadges';
import { CQC_DOMAIN_LABELS, CQC_DOMAIN_OPTIONS } from '../../../../../../constants/cqc';
import { services } from '../../../../../../lib/api';
import { useOrganisationPermission } from '../../../../../../lib/usePermission';
import { messageOf } from '../../../../../../lib/validation';

function Detail() {
  const id = useSearchParams().get('id') ?? '';
  const canConfigure = useOrganisationPermission('compliance:configure');
  const [detail, setDetail] = useState<RegulationDetail | null>(null);
  const [problem, setProblem] = useState('');
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ reference: '', title: '', description: '', expectedEvidence: '', domains: [] as string[] });
  const [busy, setBusy] = useState(false);
  const [reverting, setReverting] = useState<number | null>(null);

  const load = useCallback(() => services.cqc.regulationDetail(id).then(setDetail).catch((error) => setProblem(messageOf(error))), [id]);
  useEffect(() => { if (id) void load(); else setProblem('No regulation was chosen.'); }, [id, load]);

  if (problem) return <div className="card empty"><strong>{problem}</strong><p><Link href="/compliance/cqc/regulations/">Back to regulations</Link></p></div>;
  if (!detail) return <div className="skeleton" style={{ height: 240 }} />;

  const open = () => { setForm({ reference: detail.reference, title: detail.title, description: detail.description ?? '', expectedEvidence: detail.expectedEvidence ?? '', domains: detail.domains }); setEditing(true); };
  const regulationId = detail.id;
  async function revert() {
    if (reverting === null) return;
    setBusy(true);
    try {
      await services.cqc.revertRegulation(regulationId, reverting);
      toast(`Wording from version ${reverting} restored as a new version.`);
      await load();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
      setReverting(null);
    }
  }

  async function save() {
    setBusy(true);
    try {
      await services.cqc.updateRegulation(regulationId, { ...form, description: form.description, expectedEvidence: form.expectedEvidence });
      setEditing(false);
      toast('Saved. The earlier wording is kept in the version history.');
      await load();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        title={`${detail.reference} · ${detail.title}`}
        subtitle={`Version ${detail.version}${detail.isActive ? '' : ' · retired'}`}
        actions={<><Link href="/compliance/cqc/regulations/" className="btn">Back</Link>{canConfigure ? <button type="button" className="btn primary" onClick={open}>Edit</button> : null}</>}
      />
      <div className="grid two">
        <div className="stack">
          <div className="card">
            <h3>Legal requirements</h3>
            <p style={{ marginTop: 0, whiteSpace: 'pre-wrap' }}>{detail.description || <span className="muted">No description added yet.</span>}</p>
            <dl className="mapping-list">
              <div><dt>Relevant CQC domains</dt><dd><CqcDomainBadges domains={detail.domains} /></dd></div>
              <div><dt>Expected evidence</dt><dd>{detail.expectedEvidence || <span className="muted">None described</span>}</dd></div>
              <div><dt>Requirements in the register</dt><dd>{detail.requirementCount} — <Link href={`/compliance/register/?regulationId=${detail.id}`}>view them</Link></dd></div>
            </dl>
          </div>
          <div className="card">
            <h3>Related quality statements</h3>
            {detail.statements.length ? <ul className="timeline">{detail.statements.map((entry) => <li key={entry.id}><strong>{entry.reference}</strong>&nbsp;{entry.title}<span className="muted small-text" style={{ marginLeft: 'auto' }}>{CQC_DOMAIN_LABELS[entry.domain]}</span></li>)}</ul> : <p className="muted" style={{ margin: 0 }}>None linked. Link a regulation to a statement from the framework library.</p>}
            <h3 style={{ marginTop: '1rem' }}>Related KLOEs</h3>
            {detail.kloes.length ? <ul className="timeline">{detail.kloes.map((entry) => <li key={entry.id}><strong>{entry.reference}</strong>&nbsp;{entry.question.slice(0, 120)}</li>)}</ul> : <p className="muted" style={{ margin: 0 }}>None linked.</p>}
          </div>
        </div>
        <div className="stack">
          <div className="card">
            <h3>Where it applies</h3>
            {detail.careHomes.length ? <ul className="timeline">{detail.careHomes.map((home) => <li key={home.id}>{home.name}</li>)}</ul> : <p className="muted" style={{ margin: 0 }}>No care home has a requirement linked to this regulation yet.</p>}
          </div>
          <div className="card">
            <h3>Version history</h3>
            <p className="small-text"><StatusBadge tone="g">Current</StatusBadge> version {detail.version}{detail.isSample ? <> <StatusBadge tone="n">Sample</StatusBadge></> : null}</p>
            {detail.isSample ? <p className="muted small-text">Sample means the wording is demo text that nobody has checked against the official regulation. It stops showing as sample as soon as the wording is edited and saved.</p> : null}
            {detail.versions.length ? <ul className="timeline">{detail.versions.map((entry) => <li key={entry.version}><span>Version {entry.version}: {entry.title}</span><span className="muted small-text" style={{ marginLeft: 'auto' }}>replaced {formatDate(entry.changedAt)}{entry.changedByName ? ` by ${entry.changedByName}` : ''}</span>{canConfigure ? <button type="button" className="btn small" onClick={() => setReverting(entry.version)}>Revert to this</button> : null}</li>)}</ul> : <p className="muted" style={{ margin: 0 }}>Not changed since it was added.</p>}
          </div>
        </div>
      </div>
      <ConfirmDialog open={reverting !== null} title={`Revert to version ${reverting}?`} message="The wording of that version is restored as a new version. Nothing is lost: the current wording stays in the history." confirmLabel="Revert" busy={busy} onConfirm={revert} onCancel={() => setReverting(null)} />
      <ModalDialog open={editing} title="Edit regulation" onClose={() => !busy && setEditing(false)} footer={<><button type="button" className="btn" onClick={() => setEditing(false)} disabled={busy}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save as a new version'}</button></>}>
        <div className="form-grid">
          <TextField label="Legal reference" value={form.reference} onChange={(value) => setForm({ ...form, reference: value })} required />
          <TextField label="Title" value={form.title} onChange={(value) => setForm({ ...form, title: value })} required />
        </div>
        <TextAreaField label="Description of the legal requirements" value={form.description} onChange={(value) => setForm({ ...form, description: value })} rows={4} />
        <MultiSelectField label="Relevant CQC domains" options={CQC_DOMAIN_OPTIONS} value={form.domains} onChange={(domains) => setForm({ ...form, domains })} placeholder="Select domains" />
        <TextAreaField label="Expected evidence" value={form.expectedEvidence} onChange={(value) => setForm({ ...form, expectedEvidence: value })} rows={2} />
      </ModalDialog>
    </>
  );
}

export default function RegulationDetailPage() {
  return <Suspense fallback={null}><Detail /></Suspense>;
}
