'use client';

import { useMemo } from 'react';
import type { AssessableItem } from '@growthplug-care/shared-types';
import { CheckboxField } from '@growthplug-care/shared-ui';
import { CqcDomainBadges } from '../compliance/CqcDomainBadges';

interface AssessAgainstPickerProps {
  items: AssessableItem[];
  selected: string[];
  onChange: (ids: string[]) => void;
  loading: boolean;
  error?: string;
}

/** The items of the chosen frameworks, grouped by framework, each ticked on by default so all or only some can be assessed. */
export function AssessAgainstPicker({ items, selected, onChange, loading, error }: AssessAgainstPickerProps) {
  const groups = useMemo(() => {
    const byFramework = new Map<string, { name: string; items: AssessableItem[] }>();
    for (const item of items) {
      const group = byFramework.get(item.frameworkId) ?? { name: item.frameworkName, items: [] };
      group.items.push(item);
      byFramework.set(item.frameworkId, group);
    }
    return [...byFramework.entries()];
  }, [items]);
  const chosen = new Set(selected);
  const toggle = (ids: string[], on: boolean) => onChange(on ? [...new Set([...selected, ...ids])] : selected.filter((id) => !ids.includes(id)));

  if (loading) return <div className="skeleton" style={{ height: 120 }} />;
  if (!items.length) return <p className="muted small-text">Choose a framework to see what can be assessed.</p>;
  return (
    <div className="stack" style={{ gap: '.6rem' }}>
      <p className="muted small-text" style={{ margin: 0 }}>{selected.length} of {items.length} chosen.</p>
      {groups.map(([frameworkId, group]) => {
        const ids = group.items.map((item) => item.id);
        const all = ids.every((id) => chosen.has(id));
        return (
          <details key={frameworkId} className="card" style={{ padding: '.6rem .8rem' }} open={groups.length === 1}>
            <summary className="row between" style={{ cursor: 'pointer' }}>
              <strong>{group.name}</strong>
              <span className="muted small-text">{ids.filter((id) => chosen.has(id)).length} of {ids.length}</span>
            </summary>
            <CheckboxField label="All of them" checked={all} onChange={(on) => toggle(ids, on)} />
            <div className="checks">
              {group.items.map((item) => (
                <div key={item.id} className="row" style={{ gap: '.4rem', alignItems: 'flex-start' }}>
                  <CheckboxField label={`${item.reference} ${item.title}`} checked={chosen.has(item.id)} onChange={(on) => toggle([item.id], on)} />
                  <CqcDomainBadges domains={item.domains} />
                </div>
              ))}
            </div>
          </details>
        );
      })}
      {error ? <span className="error" role="alert">{error}</span> : null}
    </div>
  );
}
