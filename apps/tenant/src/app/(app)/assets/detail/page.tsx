'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { ASSET_CATEGORY_LABELS, type ActivityView, type AssetDetail, type AssetWorkOrderView } from '@growthplug-care/shared-types';
import { PageHeader, StatusFrom, TextAreaField, formatDate, formatDateTime, toast } from '@growthplug-care/shared-ui';
import { AssetPanel } from '../../../../components/assets/AssetPanel';
import { AssetStatusDialog } from '../../../../components/assets/AssetStatusDialog';
import { LinkedEvidence } from '../../../../components/assets/LinkedEvidence';
import { ReportFaultPanel } from '../../../../components/maintenance/ReportFaultPanel';
import { ASSET_STATUS_TONES } from '../../../../constants/assets';
import { WORK_ORDER_PRIORITY_TONES, WORK_ORDER_STATUS_TONES } from '../../../../constants/maintenance';
import type { AssetStatusMode } from '../../../../interfaces/asset.interface';
import { services } from '../../../../lib/api';
import { messageOf } from '../../../../lib/validation';

const money = (value: number) => `£${value.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><div className="muted small-text">{label}</div><strong>{children}</strong></div>;
}

function WorkOrderList({ rows, empty }: { rows: AssetWorkOrderView[]; empty: string }) {
  if (!rows.length) return <p className="muted" style={{ margin: 0 }}>{empty}</p>;
  return (
    <ul className="timeline">
      {rows.map((row) => (
        <li key={row.id}>
          <time>{formatDate(row.completedAt ?? row.createdAt)}</time>
          <div>
            <Link href={`/maintenance/detail/?id=${row.id}`}><strong>{row.reference}</strong></Link> {row.title}
            <div className="row" style={{ gap: '.5rem', flexWrap: 'wrap' }}>
              <StatusFrom map={WORK_ORDER_STATUS_TONES} value={row.status} />
              <StatusFrom map={WORK_ORDER_PRIORITY_TONES} value={row.priority} />
              {row.cost !== null ? <span className="cell-sub">{money(row.cost)}{row.labourHours !== null ? ` · ${row.labourHours} h` : ''}</span> : null}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

function DetailView() {
  const id = useSearchParams().get('id') ?? '';
  const [asset, setAsset] = useState<AssetDetail | null>(null);
  const [problem, setProblem] = useState('');
  const [editing, setEditing] = useState(false);
  const [statusMode, setStatusMode] = useState<AssetStatusMode | null>(null);
  const [reporting, setReporting] = useState(false);
  const [comments, setComments] = useState<ActivityView[]>([]);
  const [comment, setComment] = useState('');

  const load = useCallback(() => {
    if (!id) return;
    services.assets.get(id).then(setAsset).catch((error) => setProblem(messageOf(error)));
    services.assets.activity(id).then(setComments).catch(() => undefined);
  }, [id]);
  useEffect(load, [load]);

  async function postComment() {
    if (!comment.trim()) return;
    try {
      setComments(await services.assets.comment(id, comment.trim()));
      setComment('');
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  if (problem) return <div className="card empty"><strong>{problem}</strong><p><Link href="/assets/">Back to assets</Link></p></div>;
  if (!asset) return <div className="stack" aria-busy="true"><div className="skeleton" style={{ height: 80 }} /><div className="skeleton" style={{ height: 240 }} /></div>;

  const { permissions } = asset;
  const statusButtons: Array<{ mode: AssetStatusMode; label: string; danger?: boolean }> = [
    ...(permissions.canEdit && asset.status !== 'ACTIVE' ? [{ mode: 'ACTIVE' as const, label: 'Put back in use' }] : []),
    ...(permissions.canEdit && asset.status === 'ACTIVE' ? [{ mode: 'IN_REPAIR' as const, label: 'Mark as in repair' }] : []),
    ...(permissions.canEdit && asset.status !== 'OUT_OF_SERVICE' && asset.status !== 'IN_REPAIR' ? [{ mode: 'OUT_OF_SERVICE' as const, label: 'Take out of service' }] : []),
    ...(permissions.canRetire && asset.status !== 'RETIRED' ? [{ mode: 'RETIRED' as const, label: 'Retire', danger: true }] : []),
    ...(permissions.canRetire ? [{ mode: 'DISPOSED' as const, label: 'Record disposal', danger: true }] : []),
  ];

  return (
    <>
      <PageHeader
        title={`${asset.name} · ${asset.reference}`}
        subtitle={`${ASSET_CATEGORY_LABELS[asset.category]} · ${asset.careHomeName ?? 'Whole organisation'}${asset.location ? ` · ${asset.location}` : ''}`}
        actions={
          <>
            <Link href="/assets/" className="btn">Back</Link>
            {permissions.canReportFault ? <button type="button" className="btn" onClick={() => setReporting(true)}>Report a fault</button> : null}
            {permissions.canEdit ? <button type="button" className="btn" onClick={() => setEditing(true)}>Edit</button> : null}
            {statusButtons.map((button) => <button key={button.mode} type="button" className={`btn ${button.danger ? 'danger' : ''}`} onClick={() => setStatusMode(button.mode)}>{button.label}</button>)}
          </>
        }
      />
      {asset.serviceDueSoon ? <div className="alert a" role="status" style={{ marginBottom: '1rem' }}><span><strong>Service due:</strong> {asset.nextServiceDue ? formatDate(asset.nextServiceDue) : ''}</span></div> : null}
      {asset.warrantyExpiringSoon ? <div className="alert a" role="status" style={{ marginBottom: '1rem' }}><span><strong>Warranty ends:</strong> {asset.warrantyExpiry ? formatDate(asset.warrantyExpiry) : ''}</span></div> : null}

      <div className="grid two">
        <div className="stack">
          <div className="card">
            <div className="grid auto" style={{ gap: '1rem' }}>
              <Fact label="State"><StatusFrom map={ASSET_STATUS_TONES} value={asset.status} /></Fact>
              <Fact label="Condition">{asset.condition ?? 'Not recorded'}</Fact>
              <Fact label="Looked after by">{asset.ownerName ?? 'Nobody set'}</Fact>
              <Fact label="Last serviced">{asset.lastServiceAt ? formatDate(asset.lastServiceAt) : 'Not recorded'}</Fact>
              <Fact label="Next service due">{asset.nextServiceDue ? formatDate(asset.nextServiceDue) : 'Not set'}</Fact>
              <Fact label="Warranty ends">{asset.warrantyExpiry ? formatDate(asset.warrantyExpiry) : 'None'}</Fact>
            </div>
          </div>
          <div className="card">
            <h3>About this asset</h3>
            <div className="grid auto" style={{ gap: '1rem' }}>
              <Fact label="Made by">{asset.manufacturer ?? '—'}</Fact>
              <Fact label="Model">{asset.modelName ?? '—'}</Fact>
              <Fact label="Serial number">{asset.serialNumber ?? '—'}</Fact>
              <Fact label="Bought">{asset.purchaseDate ? formatDate(asset.purchaseDate) : '—'}</Fact>
              <Fact label="Cost">{asset.purchaseCost !== null ? money(asset.purchaseCost) : '—'}</Fact>
              <Fact label="Supplier">{asset.supplierId ?? '—'}</Fact>
            </div>
            {asset.notes ? <p style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>{asset.notes}</p> : null}
          </div>
          {asset.parent || asset.children.length ? (
            <div className="card">
              <h3>What it is part of and contains</h3>
              {asset.parent ? <p>Part of <Link href={`/assets/detail/?id=${asset.parent.id}`}>{asset.parent.name}</Link> ({asset.parent.reference})</p> : null}
              {asset.children.length ? (
                <ul className="timeline">
                  {asset.children.map((child) => <li key={child.id}><div><Link href={`/assets/detail/?id=${child.id}`}><strong>{child.name}</strong></Link> <span className="cell-sub">{child.reference}</span> <StatusFrom map={ASSET_STATUS_TONES} value={child.status} /></div></li>)}
                </ul>
              ) : null}
            </div>
          ) : null}
          <div className="card">
            <h3>Costs so far</h3>
            <div className="grid auto" style={{ gap: '1rem' }}>
              <Fact label="Jobs">{asset.costs.workOrderCount}</Fact>
              <Fact label="Completed">{asset.costs.completedCount}</Fact>
              <Fact label="Total cost">{money(asset.costs.totalCost)}</Fact>
              <Fact label="Hours of work">{asset.costs.totalLabourHours}</Fact>
            </div>
          </div>
          <div className="card">
            <h3>Service history</h3>
            <WorkOrderList rows={asset.serviceHistory} empty="No completed jobs yet." />
          </div>
          <div className="card">
            <h3>All jobs for this asset</h3>
            <WorkOrderList rows={asset.workOrders} empty="No jobs yet." />
          </div>
        </div>
        <div className="stack">
          <LinkedEvidence entityType="Asset" entityId={asset.id} canAdd={permissions.canAddEvidence} title="Certificates and photos" />
          <div className="card">
            <h3>Notes and history</h3>
            <TextAreaField label="Add a note" value={comment} onChange={setComment} rows={2} />
            <button type="button" className="btn small" onClick={postComment} disabled={!comment.trim()}>Post note</button>
            <ul className="timeline">
              {comments.map((entry) => <li key={entry.id}><time>{formatDateTime(entry.createdAt)}</time><div><strong>{entry.authorName}</strong><div>{entry.body}</div></div></li>)}
            </ul>
          </div>
        </div>
      </div>
      {editing ? <AssetPanel asset={asset} onClose={() => setEditing(false)} onSaved={(saved) => { setAsset(saved); load(); }} /> : null}
      {statusMode ? <AssetStatusDialog asset={asset} mode={statusMode} onClose={() => setStatusMode(null)} onDone={(saved) => { setAsset(saved); load(); }} /> : null}
      {reporting && asset.careHomeId ? <ReportFaultPanel seed={{ careHomeId: asset.careHomeId, assetId: asset.id, assetName: asset.name }} onClose={() => setReporting(false)} onReported={load} /> : null}
    </>
  );
}

export default function AssetDetailPage() {
  return (
    <Suspense fallback={null}>
      <DetailView />
    </Suspense>
  );
}
