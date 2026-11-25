'use client';

import Link from 'next/link';
import { PageHeader } from '@growthplug-care/shared-ui';
import { EscalationRuleSettings } from '../../../../components/incidents/EscalationRuleSettings';
import { IncidentCategorySettings } from '../../../../components/incidents/IncidentCategorySettings';
import { useOrganisationPermission } from '../../../../lib/usePermission';

export default function IncidentSettingsPage() {
  const allowed = useOrganisationPermission('incident:configure');
  if (!allowed) return <div className="card empty"><strong>You do not have access to incident settings.</strong><p><Link href="/incidents/">Back to incidents</Link></p></div>;
  return (
    <>
      <PageHeader title="Incident settings" subtitle="Categories and escalation rules for the whole organisation." actions={<Link href="/incidents/" className="btn">Back to incidents</Link>} />
      <div className="stack">
        <EscalationRuleSettings />
        <IncidentCategorySettings />
      </div>
    </>
  );
}
