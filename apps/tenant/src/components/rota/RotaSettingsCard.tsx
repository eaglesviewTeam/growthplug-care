'use client';

import { useEffect, useState } from 'react';
import type { RotaSettingsView } from '@growthplug-care/shared-types';
import { CheckboxField, TextField, toast } from '@growthplug-care/shared-ui';
import { ROTA_NUMBER_SETTINGS } from '../../constants/rota';
import type { SetupCardProps } from '../../interfaces/rota.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

export function RotaSettingsCard({ careHomeId }: SetupCardProps) {
  const [settings, setSettings] = useState<RotaSettingsView | null>(null);
  const [absenceTypes, setAbsenceTypes] = useState('');
  const [location, setLocation] = useState({ latitude: '', longitude: '' });

  function show(value: RotaSettingsView) {
    setSettings(value);
    setAbsenceTypes(value.otherAbsenceTypes.join(', '));
    setLocation({ latitude: value.latitude?.toString() ?? '', longitude: value.longitude?.toString() ?? '' });
  }

  useEffect(() => {
    setSettings(null);
    services.rotaStaffing.settings(careHomeId).then(show).catch((failure) => toast(messageOf(failure), 'error'));
  }, [careHomeId]);

  if (!settings) return null;

  async function save() {
    if (!settings) return;
    try {
      show(await services.rotaStaffing.saveSettings(careHomeId, { ...settings, latitude: location.latitude ? Number(location.latitude) : null, longitude: location.longitude ? Number(location.longitude) : null, otherAbsenceTypes: absenceTypes.split(',').map((value) => value.trim()).filter(Boolean) }));
      toast('Saved.');
    } catch (failure) {
      toast(messageOf(failure), 'error');
    }
  }

  return (
    <section className="card">
      <h3 style={{ marginTop: 0 }}>Working time and clocking</h3>
      {ROTA_NUMBER_SETTINGS.map((field) => <TextField key={field.key} label={field.label} type="number" value={String(settings[field.key])} onChange={(value) => setSettings({ ...settings, [field.key]: Number(value || 0) })} />)}
      <CheckboxField label="Breaks are paid in this home" checked={settings.paidBreaks} onChange={(paidBreaks) => setSettings({ ...settings, paidBreaks })} />
      <CheckboxField label="Check location when staff clock in or out" checked={settings.geolocationEnabled} onChange={(geolocationEnabled) => setSettings({ ...settings, geolocationEnabled })} />
      {settings.geolocationEnabled ? (
        <>
          <TextField label="Home latitude" value={location.latitude} onChange={(latitude) => setLocation({ ...location, latitude })} />
          <TextField label="Home longitude" value={location.longitude} onChange={(longitude) => setLocation({ ...location, longitude })} />
          <TextField label="Allowed distance in metres" type="number" value={String(settings.geofenceMetres)} onChange={(value) => setSettings({ ...settings, geofenceMetres: Number(value || 0) })} />
        </>
      ) : null}
      <TextField label="Other absence types, separated by commas" value={absenceTypes} onChange={setAbsenceTypes} />
      <button type="button" className="btn primary" onClick={save}>Save settings</button>
    </section>
  );
}
