'use client';

import { useCallback, useEffect, useState } from 'react';
import type { NotificationPreferenceView } from '@growthplug-care/shared-types';
import { CheckboxField, toast } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

/** One row per kind of notification, with a switch each for the app and for email. */
export function NotificationPreferencesCard() {
  const [preferences, setPreferences] = useState<NotificationPreferenceView[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    services.notificationSettings.preferences().then(setPreferences).catch((error) => toast(messageOf(error), 'error')).finally(() => setLoading(false));
  }, []);
  useEffect(load, [load]);

  const change = (category: string, channel: 'inApp' | 'email', value: boolean) =>
    setPreferences((current) => current.map((entry) => (entry.category === category ? { ...entry, [channel]: value } : entry)));

  async function save() {
    setBusy(true);
    try {
      setPreferences(await services.notificationSettings.savePreferences(preferences.map(({ category, inApp, email }) => ({ category, inApp, email }))));
      toast('Your notification choices are saved.');
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <div className="skeleton" style={{ height: 160 }} aria-busy="true" />;
  return (
    <div className="card">
      <p className="muted" style={{ marginTop: 0 }}>Choose how you hear about each kind of message. Messages marked “Always on” are important enough that they always appear in the app. Emails only say that something needs you and link to the page; they never include private details.</p>
      <ul className="timeline">
        {preferences.map((entry) => (
          <li key={entry.category} style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <div className="grow" style={{ minWidth: 220 }}>
              <strong>{entry.label}</strong>{entry.locked ? <span className="badge n" style={{ marginLeft: '.5rem' }}>Always on</span> : null}
              <div className="cell-sub">{entry.description}</div>
            </div>
            <div className="row" style={{ gap: '1.25rem' }}>
              <CheckboxField label="In the app" checked={entry.inApp} disabled={entry.locked} onChange={(checked) => change(entry.category, 'inApp', checked)} />
              <CheckboxField label="By email" checked={entry.email} onChange={(checked) => change(entry.category, 'email', checked)} />
            </div>
          </li>
        ))}
      </ul>
      <button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save my choices'}</button>
    </div>
  );
}
