'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import type { OccupancyRow } from '@growthplug-care/shared-types';
import { PageHeader } from '@growthplug-care/shared-ui';
import { OccupancyStrip } from '../../../components/residents/OccupancyStrip';
import { ResidentProfilePanel } from '../../../components/residents/ResidentProfilePanel';
import { services } from '../../../lib/api';
import { usePermission } from '../../../lib/usePermission';
import { useCareHomeStore } from '../../../store/care-home.store';

function ResidentsOverview() {
  const router = useRouter();
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const canView = usePermission('resident:view');
  const canCreate = usePermission('resident:create');
  const canManageRooms = usePermission('resident:assign');
  const [adding, setAdding] = useState(false);
  const [occupancy, setOccupancy] = useState<OccupancyRow[]>([]);

  useEffect(() => {
    if (canView) services.residents.occupancy(careHomeContext ? { careHomeId: careHomeContext } : undefined).then(setOccupancy).catch(() => undefined);
  }, [canView, careHomeContext]);

  return (
    <>
      <PageHeader
        title="Residents"
        subtitle="Rooms, beds and the people living in your homes. Personal and health information: access is recorded."
        actions={canCreate ? <button type="button" className="btn primary" onClick={() => setAdding(true)}>＋ Record an enquiry</button> : undefined}
      />
      {canView ? (
        <>
          <OccupancyStrip rows={occupancy} showHomes={!careHomeContext} />
          <div className="grid kpis">
            {canCreate ? <div className="card"><h3>Record an enquiry</h3><p className="muted">Capture a new enquiry before admission.</p><button type="button" className="btn" onClick={() => setAdding(true)}>Record an enquiry</button></div> : null}
            {canManageRooms ? <div className="card"><h3>Manage rooms</h3><p className="muted">Availability, beds and room history.</p><Link href="/residents/rooms/" className="btn">Open rooms</Link></div> : null}
            <div className="card"><h3>Manage residents</h3><p className="muted">Stage, details and admissions.</p><Link href="/residents/manage/" className="btn">Open residents</Link></div>
          </div>
        </>
      ) : (
        <div className="card empty"><strong>You can record enquiries but not read resident records.</strong><p>Each enquiry goes to the people who manage admissions for the home.</p>{canCreate ? <button type="button" className="btn primary" onClick={() => setAdding(true)}>Record an enquiry</button> : null}</div>
      )}
      {adding ? <ResidentProfilePanel onClose={() => setAdding(false)} onCreated={(created, canOpen) => (canOpen ? router.push(`/residents/detail/?id=${created.id}`) : router.push('/residents/manage/'))} /> : null}
    </>
  );
}

export default function ResidentsPage() {
  return (
    <Suspense fallback={null}>
      <ResidentsOverview />
    </Suspense>
  );
}
