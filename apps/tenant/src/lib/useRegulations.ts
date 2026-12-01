import { useEffect, useMemo, useState } from 'react';
import type { RegulationView } from '@growthplug-care/shared-types';
import { services } from './api';

/** The configured regulations as typing suggestions, and a way to find which one a typed value names. */
export function useRegulations() {
  const [regulations, setRegulations] = useState<RegulationView[]>([]);
  useEffect(() => {
    services.cqc.regulations().then((rows) => setRegulations(rows.filter((row) => row.isActive))).catch(() => undefined);
  }, []);
  const label = (row: RegulationView) => `${row.reference} · ${row.title}`;
  const suggestions = useMemo(() => regulations.map(label), [regulations]);
  const match = (typed: string) => {
    const text = typed.trim().toLowerCase();
    return text ? regulations.find((row) => label(row).toLowerCase() === text || row.reference.toLowerCase() === text) : undefined;
  };
  return { suggestions, match };
}
