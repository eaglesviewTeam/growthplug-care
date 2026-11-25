'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { VEHICLE_DOCUMENT_KEYS, VEHICLE_DOCUMENT_LABELS, type VehicleDetail } from '@growthplug-care/shared-types';
import { PageHeader, StatusFrom, formatDate, formatDateTime } from '@growthplug-care/shared-ui';
import { InspectionPanel } from '../../../../components/transport/InspectionPanel';
import { VehicleEvidence } from '../../../../components/transport/VehicleEvidence';
import { VehicleFormPanel } from '../../../../components/transport/VehicleFormPanel';
import { BOOKING_STATUS_TONES, COMPLIANCE_TONES, ROADWORTHINESS_TONES, VEHICLE_STATUS_TONES } from '../../../../constants/transport';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';
import { messageOf } from '../../../../lib/validation';

function describeDays(days: number | null): string {
  if (days === null) return '';
  if (days < 0) return `${-days} day${days === -1 ? '' : 's'} ago`;
  if (days === 0) return 'today';
  return `in ${days} day${days === 1 ? '' : 's'}`;
}

function DetailView() {
  const id = useSearchParams().get('id') ?? '';
  const [vehicle, setVehicle] = useState<VehicleDetail | null>(null);
  const [problem, setProblem] = useState('');
  const [editing, setEditing] = useState(false);
  const [inspecting, setInspecting] = useState(false);
  const canAddEvidence = usePermission('evidence:create', vehicle?.careHomeId);

  const load = useCallback(() => {
    if (!id) return;
    services.transport.vehicle(id).then(setVehicle).catch((error) => setProblem(messageOf(error)));
  }, [id]);
  useEffect(load, [load]);

  if (problem) return <div className="card empty"><strong>{problem}</strong><p><Link href="/transport/?tab=vehicles">Back to vehicles</Link></p></div>;
  if (!vehicle) return <div className="stack" aria-busy="true"><div className="skeleton" style={{ height: 80 }} /><div className="skeleton" style={{ height: 240 }} /></div>;

  return (
    <>
      <PageHeader
        title={vehicle.registration}
        subtitle={`${vehicle.reference} · ${[vehicle.make, vehicle.modelName].filter(Boolean).join(' ') || vehicle.vehicleType} · ${vehicle.careHomeName}`}
        actions={
          <>
            <Link href="/transport/?tab=vehicles" className="btn">Back</Link>
            {vehicle.permissions.canEdit ? <button type="button" className="btn" onClick={() => setEditing(true)}>Change details</button> : null}
            {vehicle.permissions.canInspect && vehicle.status === 'IN_SERVICE' ? <button type="button" className="btn primary" onClick={() => setInspecting(true)}>Inspect the vehicle</button> : null}
          </>
        }
      />
      {vehicle.roadworthiness === 'EXPIRED' ? <div className="alert r" role="alert"><span><strong>This vehicle must not be driven.</strong> One of its MOT, tax or insurance dates has passed, so it cannot be booked.</span></div> : null}
      {vehicle.status === 'OFF_ROAD' ? <div className="alert a" role="status"><span>This vehicle is off the road and cannot be booked.</span></div> : null}
      {vehicle.inspectionOverdue ? <div className="alert a" role="status"><span>{vehicle.lastInspectionAt ? `It was last inspected on ${formatDate(vehicle.lastInspectionAt)}.` : 'It has never been inspected.'} Inspect it before its next trip.</span></div> : null}

      <div className="grid two">
        <div className="stack">
          <div className="card">
            <div className="grid auto" style={{ gap: '1rem' }}>
              <div><div className="muted small-text">State</div><StatusFrom map={VEHICLE_STATUS_TONES} value={vehicle.status} /></div>
              <div><div className="muted small-text">Papers</div><StatusFrom map={ROADWORTHINESS_TONES} value={vehicle.roadworthiness} /></div>
              <div><div className="muted small-text">Seats</div><strong>{vehicle.seats}{vehicle.wheelchairSpaces ? ` (${vehicle.wheelchairSpaces} wheelchair)` : ''}</strong></div>
              <div><div className="muted small-text">Mileage</div><strong>{vehicle.mileage != null ? vehicle.mileage.toLocaleString('en-GB') : 'Not recorded'}</strong></div>
            </div>
          </div>
          <div className="card">
            <h3>Papers and servicing</h3>
            <ul className="timeline">
              {VEHICLE_DOCUMENT_KEYS.map((key) => {
                const document = vehicle.documents[key];
                return (
                  <li key={key}>
                    <time>{VEHICLE_DOCUMENT_LABELS[key]}</time>
                    <div>
                      <StatusFrom map={COMPLIANCE_TONES} value={document.state} />
                      <div className="cell-sub">{document.dueDate ? `${formatDate(document.dueDate)} (${describeDays(document.daysRemaining)})` : 'No date recorded'}</div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="card">
            <h3>Inspections</h3>
            {!vehicle.inspections.length ? <p className="muted" style={{ margin: 0 }}>No inspections yet.</p> : null}
            <ul className="timeline">
              {vehicle.inspections.map((inspection) => (
                <li key={inspection.id}>
                  <time>{formatDateTime(inspection.inspectedAt)}</time>
                  <div>
                    <strong>{inspection.passed ? 'All clear' : 'Problems found'}</strong> · {inspection.inspectorName}{inspection.mileage != null ? ` · ${inspection.mileage.toLocaleString('en-GB')} miles` : ''}
                    {inspection.defects ? <div style={{ whiteSpace: 'pre-wrap' }}>{inspection.defects}</div> : null}
                    {!inspection.passed ? <ul style={{ margin: '.3rem 0 0', paddingLeft: '1.1rem' }}>{inspection.results.filter((result) => !result.ok).map((result) => <li key={result.item}>{result.item}{result.note ? `: ${result.note}` : ''}</li>)}</ul> : null}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="stack">
          <div className="card">
            <h3>Coming up</h3>
            {!vehicle.upcomingBookings.length ? <p className="muted" style={{ margin: 0 }}>Nothing booked.</p> : null}
            <ul className="timeline">
              {vehicle.upcomingBookings.map((booking) => (
                <li key={booking.id}>
                  <time>{formatDateTime(booking.departAt)}</time>
                  <div>
                    <Link href={`/transport/bookings/detail/?id=${booking.id}`}>{booking.purpose}</Link> to {booking.destination}
                    <div><StatusFrom map={BOOKING_STATUS_TONES} value={booking.status} /></div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          {vehicle.notes ? <div className="card"><h3>Notes</h3><p style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{vehicle.notes}</p></div> : null}
          <VehicleEvidence vehicleId={vehicle.id} canAdd={canAddEvidence} />
        </div>
      </div>
      {editing ? <VehicleFormPanel vehicle={vehicle} onClose={() => setEditing(false)} onSaved={setVehicle} /> : null}
      {inspecting ? <InspectionPanel vehicle={vehicle} onClose={() => setInspecting(false)} onRecorded={setVehicle} /> : null}
    </>
  );
}

export default function VehicleDetailPage() {
  return (
    <Suspense fallback={null}>
      <DetailView />
    </Suspense>
  );
}
