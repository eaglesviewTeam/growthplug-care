'use client';

import { useEffect, useState } from 'react';
import { SelectField, SideSlider, toast } from '@growthplug-care/shared-ui';
import type { DriverOptions, TransportBookingDetail, VehicleSummary } from '@growthplug-care/shared-types';
import { services } from '../../lib/api';
import { useUserChoices } from '../../lib/useUserChoices';
import { messageOf } from '../../lib/validation';
import { ConflictList } from './ConflictList';

/** Allocates a vehicle and a driver. Anything unsafe or double-booked is refused, with the reason. */
export function ConfirmBookingPanel({ booking, onClose, onConfirmed }: { booking: TransportBookingDetail; onClose: () => void; onConfirmed: (booking: TransportBookingDetail) => void }) {
  const [vehicles, setVehicles] = useState<VehicleSummary[]>([]);
  const [drivers, setDrivers] = useState<DriverOptions | null>(null);
  const staff = useUserChoices();
  const [vehicleId, setVehicleId] = useState(booking.vehicleId ?? '');
  const [driverId, setDriverId] = useState(booking.driverId ?? '');
  const [refusal, setRefusal] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    services.transport.vehicles({ status: 'IN_SERVICE', limit: 100 }).then((result) => setVehicles(result.data)).catch(() => undefined);
    services.transport.drivers(booking.careHomeId).then(setDrivers).catch(() => setDrivers({ drivers: [], licenceRecordsExist: false }));
  }, [booking.careHomeId]);

  const driverOptions = drivers?.licenceRecordsExist ? drivers.drivers.map((driver) => ({ value: driver.id, label: driver.name })) : staff;
  const seatsNeeded = booking.passengerCount + 1;

  async function confirm() {
    if (!vehicleId || !driverId) return setRefusal('Choose a vehicle and a driver.');
    setBusy(true);
    setRefusal('');
    try {
      const confirmed = await services.transport.confirmBooking(booking.id, { vehicleId, driverId });
      toast('Trip confirmed. The person who asked has been told.');
      onConfirmed(confirmed);
      onClose();
    } catch (error) {
      setRefusal(messageOf(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider
      title={`Confirm ${booking.reference}`}
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={confirm} disabled={busy}>{busy ? 'Checking…' : 'Confirm the trip'}</button></>}
    >
      <p style={{ marginTop: 0 }}><strong>{booking.purpose}</strong> to {booking.destination}<br /><span className="muted small-text">{booking.passengerCount} passengers{booking.wheelchairCount ? `, ${booking.wheelchairCount} in a wheelchair` : ''}: at least {seatsNeeded} seats with the driver</span></p>
      <SelectField
        label="Vehicle"
        value={vehicleId}
        onChange={setVehicleId}
        options={vehicles.map((vehicle) => ({ value: vehicle.id, label: `${vehicle.registration} · ${vehicle.seats} seats${vehicle.wheelchairSpaces ? `, ${vehicle.wheelchairSpaces} wheelchair` : ''}${vehicle.roadworthiness === 'EXPIRED' ? ' (papers expired)' : ''}` }))}
        placeholder="Choose a vehicle"
        required
      />
      <SelectField label="Driver" value={driverId} onChange={setDriverId} options={driverOptions} placeholder="Choose a driver" required />
      {drivers && !drivers.licenceRecordsExist ? <p className="alert a" role="status">Driving licences are not recorded yet, so the driver’s licence cannot be checked. Record them under workforce.</p> : null}
      {refusal ? <div className="alert r" role="alert">{refusal}</div> : null}
      <ConflictList conflicts={booking.conflicts} />
    </SideSlider>
  );
}
