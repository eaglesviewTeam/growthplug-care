'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useState } from 'react';
import { services } from './api';
import { usePermission } from './usePermission';

interface Choice {
  value: string;
  label: string;
}

/** Residents and incidents in one home, to link feedback to. Each list needs its own view permission. */
export function useFeedbackLookups(careHomeId: string): { residents: Choice[]; incidents: Choice[] } {
  const canSeeResidents = usePermission('resident:view', careHomeId || undefined);
  const canSeeIncidents = usePermission('incident:view', careHomeId || undefined);
  const [residents, setResidents] = useState<Choice[]>([]);
  const [incidents, setIncidents] = useState<Choice[]>([]);

  useEffect(() => {
    if (!careHomeId || !canSeeResidents) return setResidents([]);
    services.residents.list({ ...OPTIONS_QUERY, careHomeId }).then((result) => setResidents(result.data.map((row) => ({ value: row.id, label: row.displayName })))).catch(() => setResidents([]));
  }, [careHomeId, canSeeResidents]);

  useEffect(() => {
    if (!careHomeId || !canSeeIncidents) return setIncidents([]);
    services.incidents.list({ ...OPTIONS_QUERY, careHomeId }).then((result) => setIncidents(result.data.map((row) => ({ value: row.id, label: `${row.reference} ${row.title}` })))).catch(() => setIncidents([]));
  }, [careHomeId, canSeeIncidents]);

  return { residents, incidents };
}
