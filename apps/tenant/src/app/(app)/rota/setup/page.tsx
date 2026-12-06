'use client';

import { PageHeader } from '@growthplug-care/shared-ui';
import { RequirementsCard } from '../../../../components/rota/RequirementsCard';
import { RotaSettingsCard } from '../../../../components/rota/RotaSettingsCard';
import { RotaTabs } from '../../../../components/rota/RotaTabs';
import { TemplatesCard } from '../../../../components/rota/TemplatesCard';
import { useCareHomeStore } from '../../../../store/care-home.store';

export default function RotaSetupPage() {
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  return (
    <>
      <PageHeader title="Rota setup" subtitle="Shift templates, minimum staffing and working-time rules for this home." />
      <RotaTabs />
      {!careHomeId ? <div className="card empty"><strong>Choose a care home to set it up</strong></div> : (
        <div className="stack">
          <RequirementsCard careHomeId={careHomeId} />
          <TemplatesCard careHomeId={careHomeId} />
          <RotaSettingsCard careHomeId={careHomeId} />
        </div>
      )}
    </>
  );
}
