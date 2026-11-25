'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { PageHeader } from '@growthplug-care/shared-ui';
import { BookingsTab } from '../../../components/transport/BookingsTab';
import { RequestBookingPanel } from '../../../components/transport/RequestBookingPanel';
import { VehicleFormPanel } from '../../../components/transport/VehicleFormPanel';
import { VehiclesTab } from '../../../components/transport/VehiclesTab';
import type { TransportTab } from '../../../interfaces/transport.interface';
import { usePermission } from '../../../lib/usePermission';

function TransportView() {
  const router = useRouter();
  const params = useSearchParams();
  const canRequest = usePermission('transport:create');
  const canManage = usePermission('transport:edit');
  const [tab, setTab] = useState<TransportTab>(params.get('tab') === 'vehicles' ? 'vehicles' : 'bookings');
  const [requesting, setRequesting] = useState(false);
  const [adding, setAdding] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const refresh = () => setReloadKey((value) => value + 1);

  return (
    <>
      <PageHeader
        title="Transport"
        subtitle="Book trips, see what is on this week, and keep every vehicle safe and legal."
        actions={
          <>
            {canManage ? <button type="button" className="btn" onClick={() => setAdding(true)}>＋ Add a vehicle</button> : null}
            {canRequest ? <button type="button" className="btn primary" onClick={() => setRequesting(true)}>＋ Request a trip</button> : null}
          </>
        }
      />
      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'bookings'} className={tab === 'bookings' ? 'on' : ''} onClick={() => setTab('bookings')}>Trips</button>
        <button type="button" role="tab" aria-selected={tab === 'vehicles'} className={tab === 'vehicles' ? 'on' : ''} onClick={() => setTab('vehicles')}>Vehicles</button>
      </div>
      {tab === 'bookings' ? <BookingsTab reloadKey={reloadKey} /> : <VehiclesTab reloadKey={reloadKey} />}
      {requesting ? <RequestBookingPanel onClose={() => setRequesting(false)} onRequested={(booking) => router.push(`/transport/bookings/detail/?id=${booking.id}`)} /> : null}
      {adding ? <VehicleFormPanel onClose={() => setAdding(false)} onSaved={(vehicle) => { setTab('vehicles'); refresh(); router.push(`/transport/detail/?id=${vehicle.id}`); }} /> : null}
    </>
  );
}

export default function TransportPage() {
  return (
    <Suspense fallback={null}>
      <TransportView />
    </Suspense>
  );
}
