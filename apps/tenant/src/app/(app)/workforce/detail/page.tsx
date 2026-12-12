'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import type { WorkforceDetail } from '@growthplug-care/shared-types';
import { ConfirmDialog, DataTable, PageHeader, StatusFrom, formatDate, toast } from '@growthplug-care/shared-ui';
import { PersonRecordPanel } from '../../../../components/workforce/PersonRecordPanel';
import { RecordTrainingPanel } from '../../../../components/workforce/RecordTrainingPanel';
import { RequirementsTable } from '../../../../components/workforce/RequirementsTable';
import { DATED_STATE_TONES, EMPLOYMENT_STATUS_LABELS, WORKFORCE_STATE_TONES, WORKFORCE_TABS } from '../../../../constants/workforce';
import type { PersonRecordKind, WorkforceTabKey } from '../../../../interfaces/workforce.interface';
import { services } from '../../../../lib/api';
import { downloadEvidence } from '../../../../lib/download';
import { PersonPhotoControls } from '../../../../components/PersonPhotoControls';
import { usePermission } from '../../../../lib/usePermission';
import { messageOf } from '../../../../lib/validation';

interface Removal {
  label: string;
  run: () => Promise<unknown>;
}

function DetailView() {
  const id = useSearchParams().get('id') ?? '';
  const [detail, setDetail] = useState<WorkforceDetail | null>(null);
  const [problem, setProblem] = useState('');
  const [tab, setTab] = useState<WorkforceTabKey>('training');
  const [recording, setRecording] = useState(false);
  const [adding, setAdding] = useState<PersonRecordKind | null>(null);
  const [removal, setRemoval] = useState<Removal | null>(null);
  const canManageUsers = usePermission('user:edit');

  const load = useCallback(() => {
    if (!id) return;
    services.workforce.person(id).then(setDetail).catch((error) => setProblem(messageOf(error)));
  }, [id]);
  useEffect(load, [load]);

  async function confirmRemoval() {
    if (!removal) return;
    try {
      await removal.run();
      toast('Removed.');
      setRemoval(null);
      load();
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  if (problem) return <div className="card empty"><strong>{problem}</strong><p><Link href="/workforce/">Back to the register</Link></p></div>;
  if (!detail) return <div className="stack" aria-busy="true"><div className="skeleton" style={{ height: 80 }} /><div className="skeleton" style={{ height: 240 }} /></div>;

  const { canRecord, canEdit } = detail.permissions;
  const reviews = detail.reviews;
  const addButton = (kind: PersonRecordKind, label: string) => (canRecord ? <button type="button" className="btn small" onClick={() => setAdding(kind)}>＋ {label}</button> : null);
  const remove = (label: string, run: () => Promise<unknown>) => (canEdit ? <button type="button" className="btn small" onClick={() => setRemoval({ label, run })}>Remove</button> : null);

  return (
    <>
      <PageHeader
        title={detail.name}
        subtitle={`${detail.jobTitle ?? 'No job title'}${detail.employeeId ? ` · ${detail.employeeId}` : ''} · ${detail.homes.map((home) => home.name).join(', ') || 'Group level'} · ${EMPLOYMENT_STATUS_LABELS[detail.employmentStatus]}`}
        actions={
          <>
            <Link href="/workforce/" className="btn">Back</Link>
            {canManageUsers ? <Link href="/administration/users/" className="btn">Account details</Link> : null}
            {canRecord ? <button type="button" className="btn primary" onClick={() => setRecording(true)}>＋ Record training</button> : null}
          </>
        }
      />
      <div className="card">
        <PersonPhotoControls userId={detail.id} name={detail.name} size={72} canEdit={canManageUsers} />
      </div>
      <div className="card">
        <div className="grid auto" style={{ gap: '1rem' }}>
          <div><div className="muted small-text">Overall</div><StatusFrom map={WORKFORCE_STATE_TONES} value={detail.state} /></div>
          <div><div className="muted small-text">Training in date</div><strong>{detail.trainingCompliancePercent}%</strong></div>
          <div><div className="muted small-text">Manager</div><strong>{detail.manager?.displayName ?? 'None'}</strong></div>
          <div><div className="muted small-text">Next supervision</div><strong>{detail.nextSupervisionDue ? formatDate(detail.nextSupervisionDue) : 'Not recorded'}</strong></div>
          <div><div className="muted small-text">Next appraisal</div><strong>{detail.nextAppraisalDue ? formatDate(detail.nextAppraisalDue) : 'Not recorded'}</strong></div>
        </div>
      </div>
      <nav className="tabs" aria-label="Sections of this person's record" style={{ marginTop: '1rem' }}>
        {WORKFORCE_TABS.map((entry) => <button key={entry.key} type="button" className={tab === entry.key ? 'on' : undefined} aria-current={tab === entry.key ? 'true' : undefined} onClick={() => setTab(entry.key)}>{entry.label}</button>)}
      </nav>

      {tab === 'training' ? (
        <div className="stack">
          <div className="card flush"><RequirementsTable requirements={detail.requirements} /></div>
          <div className="card flush">
            <DataTable
              rows={detail.records}
              rowKey={(row) => row.id}
              emptyTitle="No training recorded"
              columns={[
                { key: 'course', header: 'Completed training', render: (row) => <><div className="cell-title">{row.courseName}</div><div className="cell-sub">{row.courseCode}{row.source === 'BUDLEARN' ? ' · from BudLearn' : ''}</div></> },
                { key: 'done', header: 'Completed', render: (row) => formatDate(row.completedAt) },
                { key: 'expires', header: 'Expires', render: (row) => (row.expiresAt ? formatDate(row.expiresAt) : 'No expiry') },
                { key: 'certificate', header: 'Certificate', render: (row) => (row.certificateEvidenceId ? <button type="button" className="btn small" onClick={() => void downloadEvidence(row.certificateEvidenceId as string, `${row.courseCode}-certificate`).catch((error) => toast(messageOf(error), 'error'))}>Download</button> : <span className="muted">None</span>) },
                { key: 'actions', header: '', render: (row) => remove(`${row.courseName} completion`, () => services.workforce.removeTrainingRecord(row.id)) },
              ]}
            />
          </div>
        </div>
      ) : null}

      {tab === 'qualifications' ? (
        <div className="card flush">
          <div className="row between" style={{ padding: '1rem' }}><h3 style={{ margin: 0 }}>Qualifications</h3>{addButton('qualification', 'Add a qualification')}</div>
          <DataTable
            rows={detail.qualifications}
            rowKey={(row) => row.id}
            emptyTitle="No qualifications recorded"
            columns={[
              { key: 'title', header: 'Qualification', render: (row) => <><div className="cell-title">{row.title}</div><div className="cell-sub">{row.awardingBody ?? ''}</div></> },
              { key: 'awarded', header: 'Awarded', render: (row) => (row.awardedAt ? formatDate(row.awardedAt) : '') },
              { key: 'actions', header: '', render: (row) => remove(row.title, () => services.workforce.removeQualification(detail.id, row.id)) },
            ]}
          />
        </div>
      ) : null}

      {tab === 'registration' ? (
        <div className="card flush">
          <div className="row between" style={{ padding: '1rem' }}><h3 style={{ margin: 0 }}>Professional registration</h3>{addButton('registration', 'Add a registration')}</div>
          <DataTable
            rows={detail.registrations}
            rowKey={(row) => row.id}
            emptyTitle="No registration recorded"
            emptyHint="Only needed for roles that require one, such as nurses."
            columns={[
              { key: 'body', header: 'Registered with', render: (row) => <><div className="cell-title">{row.body}</div><div className="cell-sub">{row.registrationNumber}</div></> },
              { key: 'expires', header: 'Expires', render: (row) => (row.expiresAt ? formatDate(row.expiresAt) : 'No expiry') },
              { key: 'checked', header: 'Last checked', render: (row) => (row.lastCheckedAt ? formatDate(row.lastCheckedAt) : <span className="muted">Never</span>) },
              { key: 'state', header: 'State', render: (row) => <StatusFrom map={DATED_STATE_TONES} value={row.state} /> },
              { key: 'actions', header: '', render: (row) => remove(`${row.body} registration`, () => services.workforce.removeRegistration(detail.id, row.id)) },
            ]}
          />
        </div>
      ) : null}

      {tab === 'competencies' ? (
        <div className="card flush">
          <div className="row between" style={{ padding: '1rem' }}><h3 style={{ margin: 0 }}>Competency assessments</h3>{addButton('competency', 'Record an assessment')}</div>
          <DataTable
            rows={detail.competencies}
            rowKey={(row) => row.id}
            emptyTitle="No assessments recorded"
            columns={[
              { key: 'competency', header: 'Competency', render: (row) => <><div className="cell-title">{row.competency}</div><div className="cell-sub">{row.assessorName ? `Assessed by ${row.assessorName}` : ''}</div></> },
              { key: 'assessed', header: 'Assessed', render: (row) => formatDate(row.assessedAt) },
              { key: 'result', header: 'Result', render: (row) => (row.isCompetent ? 'Competent' : 'Not yet competent') },
              { key: 'due', header: 'Reassess by', render: (row) => (row.nextDueAt ? formatDate(row.nextDueAt) : '') },
              { key: 'state', header: 'State', render: (row) => <StatusFrom map={DATED_STATE_TONES} value={row.state} /> },
              { key: 'actions', header: '', render: (row) => remove(row.competency, () => services.workforce.removeCompetency(detail.id, row.id)) },
            ]}
          />
        </div>
      ) : null}

      {tab === 'reviews' ? (
        <div className="card flush">
          <div className="row between" style={{ padding: '1rem' }}>
            <h3 style={{ margin: 0 }}>Supervision and appraisal</h3>
            <span className="row">{addButton('supervision', 'Supervision')}{addButton('appraisal', 'Appraisal')}</span>
          </div>
          <div style={{ padding: '0 1rem 1rem' }}>
            <span className="cell-sub">Supervision </span><StatusFrom map={DATED_STATE_TONES} value={detail.supervisionState} />{' '}
            <span className="cell-sub">Appraisal </span><StatusFrom map={DATED_STATE_TONES} value={detail.appraisalState} />
          </div>
          <DataTable
            rows={reviews}
            rowKey={(row) => row.id}
            emptyTitle="Nothing recorded yet"
            columns={[
              { key: 'type', header: 'Type', render: (row) => <><div className="cell-title">{row.type === 'SUPERVISION' ? 'Supervision' : 'Appraisal'}</div><div className="cell-sub">{row.conductedByName ? `With ${row.conductedByName}` : ''}</div></> },
              { key: 'held', header: 'Held', render: (row) => formatDate(row.occurredAt) },
              { key: 'next', header: 'Next due', render: (row) => (row.nextDueAt ? formatDate(row.nextDueAt) : '') },
              { key: 'notes', header: 'Notes', render: (row) => row.notes ?? '' },
              { key: 'actions', header: '', render: (row) => remove(row.type === 'SUPERVISION' ? 'supervision' : 'appraisal', () => services.workforce.removeReview(detail.id, row.id)) },
            ]}
          />
        </div>
      ) : null}

      {recording ? <RecordTrainingPanel userId={detail.id} onClose={() => setRecording(false)} onRecorded={load} /> : null}
      {adding ? <PersonRecordPanel userId={detail.id} kind={adding} onClose={() => setAdding(null)} onSaved={load} /> : null}
      <ConfirmDialog open={!!removal} title="Remove this record?" message={`This removes ${removal?.label ?? 'the record'} from ${detail.name}'s file. The change is recorded in the audit log.`} confirmLabel="Remove" danger onConfirm={confirmRemoval} onCancel={() => setRemoval(null)} />
    </>
  );
}

export default function WorkforceDetailPage() {
  return (
    <Suspense fallback={null}>
      <DetailView />
    </Suspense>
  );
}
