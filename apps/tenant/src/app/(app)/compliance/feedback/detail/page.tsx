'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import type { ComplimentDetail } from '@growthplug-care/shared-types';
import { ConfirmDialog, PageHeader, StatusBadge, formatDate, toast } from '@growthplug-care/shared-ui';
import { ComplaintEvidence } from '../../../../../components/complaints/ComplaintEvidence';
import { ComplimentPanel } from '../../../../../components/feedback/ComplimentPanel';
import { services } from '../../../../../lib/api';
import { usePermission } from '../../../../../lib/usePermission';
import { messageOf } from '../../../../../lib/validation';

const yesNo = (value: boolean | null) => (value === null ? 'Not decided' : value ? 'Yes' : 'No');

function ComplimentView() {
  const id = useSearchParams().get('id') ?? '';
  const router = useRouter();
  const [detail, setDetail] = useState<ComplimentDetail | null>(null);
  const [problem, setProblem] = useState('');
  const [editing, setEditing] = useState(false);
  const [removing, setRemoving] = useState(false);
  const canEdit = usePermission('complaint:edit', detail?.careHomeId);
  const canRemove = usePermission('complaint:close', detail?.careHomeId);
  const canAddEvidence = usePermission('evidence:create', detail?.careHomeId);

  const load = useCallback(() => {
    if (id) services.compliments.get(id).then(setDetail).catch((error) => setProblem(messageOf(error)));
  }, [id]);
  useEffect(load, [load]);

  async function remove() {
    try {
      await services.compliments.remove(id);
      toast('Compliment removed.');
      router.push('/compliance/feedback/');
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  if (problem) return <div className="card empty"><strong>{problem}</strong><p><Link href="/compliance/feedback/">Back to compliments</Link></p></div>;
  if (!detail) return <div className="stack" aria-busy="true"><div className="skeleton" style={{ height: 80 }} /><div className="skeleton" style={{ height: 240 }} /></div>;

  const facts: Array<[string, React.ReactNode]> = [
    ['From', `${detail.providerName ?? 'Not named'} (${detail.providerType})`],
    ['Contact', detail.providerContact ?? '—'],
    ['Resident', detail.residentName ?? '—'],
    ['Arrived by', detail.channel],
    ['Received by', detail.receivedByName],
    ['Received on', formatDate(detail.receivedAt)],
    ['Staff named', detail.staffNames.length ? detail.staffNames.join(', ') : 'None'],
    ['Share with the team', yesNo(detail.shareWithTeam)],
    ['Staff recognition', yesNo(detail.staffRecognition)],
    ['Thanked', detail.acknowledged ? `Yes${detail.acknowledgementMethod ? `, by ${detail.acknowledgementMethod.toLowerCase()}` : ''}${detail.acknowledgedAt ? ` on ${formatDate(detail.acknowledgedAt)}` : ''}` : 'Not yet'],
  ];

  return (
    <>
      <PageHeader
        title={`${detail.reference} · ${detail.nature}`}
        subtitle={`${detail.careHomeName} · received ${formatDate(detail.receivedAt)}`}
        actions={<>
          <Link href="/compliance/feedback/" className="btn">Back</Link>
          {canRemove ? <button type="button" className="btn danger" onClick={() => setRemoving(true)}>Remove</button> : null}
          {canEdit ? <button type="button" className="btn primary" onClick={() => setEditing(true)}>Edit</button> : null}
        </>}
      />
      <div className="grid two">
        <div className="stack">
          <div className="card">
            <div className="row between"><h3 style={{ margin: 0 }}>What they said</h3><StatusBadge tone={detail.acknowledged ? 'g' : 'a'}>{detail.acknowledged ? 'Thanked' : 'Not thanked yet'}</StatusBadge></div>
            <p style={{ whiteSpace: 'pre-wrap' }}>{detail.details}</p>
            {detail.actionsTaken ? <p style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}><strong>Done with it:</strong> {detail.actionsTaken}</p> : null}
          </div>
          <div className="card">
            <h3>Details</h3>
            <dl className="grid auto" style={{ gap: '.8rem', margin: 0 }}>
              {facts.map(([label, value]) => <div key={label}><dt className="muted small-text">{label}</dt><dd style={{ margin: 0 }}><strong>{value}</strong></dd></div>)}
            </dl>
          </div>
        </div>
        <div className="stack">
          <ComplaintEvidence complaintId={detail.id} entityType="Compliment" canAdd={canAddEvidence} />
        </div>
      </div>
      {editing ? <ComplimentPanel compliment={detail} onClose={() => setEditing(false)} onSaved={setDetail} /> : null}
      <ConfirmDialog open={removing} title="Remove this compliment?" message="It will no longer appear in the list or the reports." confirmLabel="Remove" danger onConfirm={remove} onCancel={() => setRemoving(false)} />
    </>
  );
}

export default function ComplimentDetailPage() {
  return (
    <Suspense fallback={null}>
      <ComplimentView />
    </Suspense>
  );
}
