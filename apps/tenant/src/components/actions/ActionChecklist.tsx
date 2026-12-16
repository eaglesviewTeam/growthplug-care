'use client';

import { useState } from 'react';
import type { ActionChecklistItemView, ActionChecklistKind, CorrectiveActionDetail } from '@growthplug-care/shared-types';
import { formatDate, toast } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

interface ActionChecklistProps {
  actionId: string;
  kind: ActionChecklistKind;
  items: ActionChecklistItemView[];
  canTick: boolean;
  emptyText: string;
  /** Receives the refreshed action, so progress shown elsewhere stays in step. */
  onChanged: (action: CorrectiveActionDetail) => void;
}

/** Lines of the plan or of the verification, each one tickable and struck through when done. */
export function ActionChecklist({ actionId, kind, items, canTick, emptyText, onChanged }: ActionChecklistProps) {
  const [busyId, setBusyId] = useState('');
  const shown = items.filter((item) => item.kind === kind);

  async function tick(item: ActionChecklistItemView) {
    setBusyId(item.id);
    try { onChanged(await services.actions.tickChecklist(actionId, item.id, !item.completed)); } catch (error) { toast(messageOf(error), 'error'); } finally { setBusyId(''); }
  }

  if (!shown.length) return <p className="muted" style={{ margin: 0 }}>{emptyText}</p>;
  return (
    <ul className="plain-list" style={{ margin: 0 }}>
      {shown.map((item) => (
        <li key={item.id}>
          <label className="row" style={{ gap: '.6rem', alignItems: 'flex-start', cursor: canTick ? 'pointer' : 'default' }}>
            <input type="checkbox" checked={item.completed} disabled={!canTick || busyId === item.id} onChange={() => tick(item)} />
            <span style={item.completed ? { textDecoration: 'line-through', color: 'var(--muted)' } : undefined}>
              {item.label}
              {item.completed && item.completedByName ? <span className="cell-sub" style={{ display: 'block', textDecoration: 'none' }}>Done by {item.completedByName}{item.completedAt ? ` on ${formatDate(item.completedAt)}` : ''}</span> : null}
            </span>
          </label>
        </li>
      ))}
    </ul>
  );
}
