'use client';

import { useState } from 'react';
import { PageHeader } from '@growthplug-care/shared-ui';
import { RequirementsCard } from '../../../../components/rota/RequirementsCard';
import { ResourcePlanningCard } from '../../../../components/rota/ResourcePlanningCard';
import { RotaSettingsCard } from '../../../../components/rota/RotaSettingsCard';
import { TemplatesCard } from '../../../../components/rota/TemplatesCard';
import { SCHEDULE_SETUP_TABS } from '../../../../constants/rota';
import type { ScheduleSetupTab } from '../../../../interfaces/shift-overview.interface';
import { useCareHomeStore } from '../../../../store/care-home.store';

export default function RotaSetupPage() {
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const [tab, setTab] = useState<ScheduleSetupTab>('staffing');
  return (
    <>
      <PageHeader title="Schedule setup" subtitle="Shift templates, minimum staffing and working-time rules for this home." />
      {!careHomeId ? <div className="card empty"><strong>Choose a care home to set it up</strong></div> : (
        <>
          <div className="tabs" role="tablist">
            {SCHEDULE_SETUP_TABS.map((option) => <button key={option.value} type="button" role="tab" aria-selected={tab === option.value} className={tab === option.value ? 'on' : undefined} onClick={() => setTab(option.value)}>{option.label}</button>)}
          </div>
          {tab === 'staffing' ? <RequirementsCard careHomeId={careHomeId} /> : null}
          {tab === 'templates' ? <TemplatesCard careHomeId={careHomeId} /> : null}
          {tab === 'rules' ? <RotaSettingsCard careHomeId={careHomeId} /> : null}
          {tab === 'planning' ? <ResourcePlanningCard careHomeId={careHomeId} /> : null}
        </>
      )}
    </>
  );
}
