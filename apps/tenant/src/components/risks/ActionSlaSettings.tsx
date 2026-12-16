'use client';

import { useEffect, useState } from 'react';
import type { RiskLevel } from '@growthplug-care/shared-types';
import { RISK_LEVEL_TONES, StatusFrom, TextField, toast } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

const LEVEL_ORDER: RiskLevel[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
const SLA_MAX_DAYS = 730;

/** How many days an action is given to be put right, by how serious it is. Applies to actions raised from now on. */
export function ActionSlaSettings({ canEdit }: { canEdit: boolean }) {
  const [days, setDays] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    services.actions.sla().then((view) => setDays(Object.fromEntries(view.rules.map((rule) => [rule.riskLevel, String(rule.days)])))).catch(() => undefined);
  }, []);

  async function save() {
    const rules = LEVEL_ORDER.map((riskLevel) => ({ riskLevel, days: Number(days[riskLevel]) }));
    if (rules.some((rule) => !Number.isInteger(rule.days) || rule.days < 1 || rule.days > SLA_MAX_DAYS)) return toast(`Each period must be a whole number of days from 1 to ${SLA_MAX_DAYS}.`, 'error');
    setBusy(true);
    try { await services.actions.saveSla(rules); toast('Action deadlines saved.'); } catch (error) { toast(messageOf(error), 'error'); } finally { setBusy(false); }
  }

  return (
    <div className="card">
      <h3>Deadlines for corrective actions</h3>
      <p className="muted small-text">Days an action is given before it is due, by its level. An action raised without a due date takes the one for its level. By default: critical 3 days, high 14, medium 28, low 90 (3 months).</p>
      <div className="form-grid">
        {LEVEL_ORDER.map((level) => (
          <div key={level}>
            <div style={{ marginBottom: '.25rem' }}><StatusFrom map={RISK_LEVEL_TONES} value={level} /></div>
            <TextField label="Days" type="number" value={days[level] ?? ''} onChange={(value) => setDays({ ...days, [level]: value })} disabled={!canEdit} />
          </div>
        ))}
      </div>
      {canEdit ? <button type="button" className="btn primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save deadlines'}</button> : null}
    </div>
  );
}
