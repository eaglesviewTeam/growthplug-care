'use client';

import { useCallback, useEffect, useState } from 'react';
import type { AssessmentWordingView } from '@growthplug-care/shared-types';
import { DataTable, PageHeader, StatusBadge } from '@growthplug-care/shared-ui';
import { AssessmentWordingPanel } from '../../../../../components/care/AssessmentWordingPanel';
import { services } from '../../../../../lib/api';
import { messageOf } from '../../../../../lib/validation';

/** Where a home rewords its assessment questions and answers. Scoring is not changed here. */
export default function AssessmentWordingPage() {
  const [tools, setTools] = useState<AssessmentWordingView[] | null>(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<AssessmentWordingView | null>(null);

  const load = useCallback(() => {
    services.care.assessmentWording.list().then((rows) => { setTools(rows); setError(''); }).catch((failure) => setError(messageOf(failure)));
  }, []);
  useEffect(load, [load]);

  return (
    <>
      <PageHeader title="Assessment wording" subtitle="Put the questions and answers in your home's own words. The points and risk levels stay as they are." />
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <div className="card flush">
        <DataTable
          loading={!tools && !error}
          rows={tools ?? []}
          rowKey={(row) => row.type}
          emptyTitle="No assessments"
          columns={[
            { key: 'tool', header: 'Assessment', render: (row) => <><div className="cell-title">{row.label}</div><div className="cell-sub">{row.description}</div></> },
            { key: 'questions', header: 'Questions', render: (row) => row.questions.length },
            { key: 'state', header: 'Wording', render: (row) => (row.isCustomised ? <StatusBadge tone="b">Your own</StatusBadge> : <span className="muted">Built-in</span>) },
            { key: 'action', header: '', render: (row) => <button type="button" className="btn small" onClick={() => setEditing(row)}>Change wording</button> },
          ]}
        />
      </div>
      {editing ? <AssessmentWordingPanel tool={editing} onClose={() => setEditing(null)} onSaved={setTools} /> : null}
    </>
  );
}
