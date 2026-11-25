'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import type { ImportBatchDetail } from '@growthplug-care/shared-types';
import { StatusFrom, toast } from '@growthplug-care/shared-ui';
import { DecisionPanel } from '../../../../../components/imports/DecisionPanel';
import { ImportStepper } from '../../../../../components/imports/ImportStepper';
import { AttachFilesPanel } from '../../../../../components/imports/AttachFilesPanel';
import { MappingStep } from '../../../../../components/imports/MappingStep';
import { PreviewPanel } from '../../../../../components/imports/PreviewPanel';
import { RollbackPanel } from '../../../../../components/imports/RollbackPanel';
import { ValidationStep } from '../../../../../components/imports/ValidationStep';
import { IMPORT_STATUS_LABELS } from '../../../../../constants/imports';
import { services } from '../../../../../lib/api';
import { messageOf } from '../../../../../lib/validation';

function ImportDetail() {
  const id = useSearchParams().get('id');
  const [batch, setBatch] = useState<ImportBatchDetail | null>(null);
  const [missing, setMissing] = useState(false);

  const load = useCallback(() => {
    if (!id) return setMissing(true);
    services.imports.get(id).then(setBatch).catch((failure) => {
      setMissing(true);
      toast(messageOf(failure), 'error');
    });
  }, [id]);
  useEffect(load, [load]);

  if (missing) return <div className="card"><p>We could not find that import.</p><Link href="/administration/imports/" className="btn">Back to imports</Link></div>;
  if (!batch) return <div className="skeleton" style={{ height: 200 }} aria-busy="true" />;

  const editing = batch.status === 'UPLOADED' || batch.status === 'FAILED';
  const showChecks = batch.status === 'VALIDATED' || batch.status === 'STAGED' || batch.status === 'APPROVED' || batch.status === 'IMPORTED';
  return (
    <div className="stack">
      <div className="row-actions">
        <Link href="/administration/imports/" className="btn">← All imports</Link>
        <div><div className="cell-title">{batch.entityLabel}</div><div className="cell-sub">{batch.fileName}{batch.sheetName ? ` (sheet: ${batch.sheetName})` : ''} · {batch.totalRows} records</div></div>
        {batch.rolledBack ? <span>Undone</span> : <StatusFrom map={IMPORT_STATUS_LABELS} value={batch.status} />}
      </div>
      <ImportStepper status={batch.status} signedOff={batch.signedOff} />
      {batch.guidance.length ? <div className="card" role="note"><ul className="plain">{batch.guidance.map((note) => <li key={note}>{note}</li>)}</ul></div> : null}
      {editing || batch.status === 'UPLOADED' ? <MappingStep key={batch.status + batch.validRows} batch={batch} onChanged={setBatch} /> : null}
      {showChecks ? <ValidationStep key={batch.status} batch={batch} onChanged={setBatch} /> : null}
      {batch.permissions.canPreview && batch.status !== 'UPLOADED' ? <PreviewPanel key={`preview-${batch.status}`} batch={batch} onChanged={setBatch} /> : null}
      <DecisionPanel key={`${batch.status}-${batch.signedOff}`} batch={batch} onChanged={setBatch} />
      {batch.status === 'IMPORTED' && batch.entity === 'DOCUMENTS' ? <AttachFilesPanel batch={batch} onChanged={setBatch} /> : null}
      {batch.status === 'IMPORTED' && batch.permissions.canRollback ? <RollbackPanel batch={batch} onChanged={setBatch} /> : null}
    </div>
  );
}

export default function ImportDetailPage() {
  return <Suspense fallback={<div className="skeleton" style={{ height: 200 }} aria-busy="true" />}><ImportDetail /></Suspense>;
}
