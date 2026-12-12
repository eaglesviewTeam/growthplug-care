import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import type { CareResidentRef } from '@growthplug-care/shared-types';
import { useEffect, useState } from 'react';
import { services } from './api';

/** The residents of the chosen home (or of every home), for a picker. */
export function useResidentOptions(careHomeId: string): CareResidentRef[] {
  const [residents, setResidents] = useState<CareResidentRef[]>([]);
  useEffect(() => {
    services.care.residents({ ...OPTIONS_QUERY, ...(careHomeId ? { careHomeId } : {}) }).then((result) => setResidents(result.data)).catch(() => setResidents([]));
  }, [careHomeId]);
  return residents;
}
