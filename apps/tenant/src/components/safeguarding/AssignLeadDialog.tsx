'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useState } from 'react';
import type { SafeguardingDetail, UserView } from '@growthplug-care/shared-types';
import { SelectField, toast } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { messageOf } from '../../lib/validation';

interface AssignLeadDialogProps {
  detail: SafeguardingDetail;
  onClose: () => void;
  onDone: (detail: SafeguardingDetail) => void;
}

export function AssignLeadDialog({ detail, onClose, onDone }: AssignLeadDialogProps) {
  const canListUsers = usePermission('user:view', detail.careHomeId);
  const [people, setPeople] = useState<UserView[]>([]);
  const [leadId, setLeadId] = useState(detail.leadId ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (canListUsers) services.users.list(OPTIONS_QUERY).then((result) => setPeople(result.data.filter((person) => person.accountStatus === 'ACTIVE'))).catch(() => undefined);
  }, [canListUsers]);

  async function confirm() {
    if (!leadId) return setError('Choose who will lead this case.');
    setBusy(true);
    try {
      onDone(await services.safeguarding.assignLead(detail.id, leadId));
      toast('Safeguarding lead assigned.');
      onClose();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="overlay center" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label="Choose the safeguarding lead" style={{ width: 'min(520px, 100%)' }}>
        <h2>Choose the safeguarding lead</h2>
        <SelectField label="Lead" value={leadId} onChange={setLeadId} options={people.map((person) => ({ value: person.id, label: person.displayName }))} placeholder={canListUsers ? 'Choose a person' : 'You cannot list people'} hint="Only people who are authorised to handle safeguarding for this home can be chosen." />
        {error ? <div className="alert r" role="alert">{error}</div> : null}
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className="btn primary" onClick={confirm} disabled={busy}>{busy ? 'Please wait…' : 'Assign'}</button>
        </div>
      </div>
    </div>
  );
}
