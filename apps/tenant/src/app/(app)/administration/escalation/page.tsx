'use client';

import { useState } from 'react';
import type { EscalationRuleView } from '@growthplug-care/shared-types';
import { CheckboxField, DataTable, ListToolbar, Paginator, SelectField, StatusBadge, toast, usePaginatedList } from '@growthplug-care/shared-ui';
import { EscalationRulePanel } from '../../../../components/notifications/EscalationRulePanel';
import { ESCALATION_STATUS_FILTER_OPTIONS, ESCALATION_TRIGGER_OPTIONS } from '../../../../constants/notifications';
import { services } from '../../../../lib/api';
import { messageOf } from '../../../../lib/validation';

function whoIsTold(rule: EscalationRuleView): string {
  const parts = [rule.notifyHomeManager ? 'Care home manager' : '', rule.notifyRegionalManager ? 'Regional manager' : '', ...rule.notifyUserNames].filter(Boolean);
  return parts.join(', ');
}

export default function EscalationRulesPage() {
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', status: '', trigger: '' });
  const [editing, setEditing] = useState<EscalationRuleView | 'new' | null>(null);
  const list = usePaginatedList<EscalationRuleView>((query) => services.notificationSettings.escalationRules(query), filters);

  async function setActive(rule: EscalationRuleView, isActive: boolean) {
    try {
      await services.notificationSettings.updateEscalationRule(rule.id, { isActive });
      list.reload();
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  async function remove(rule: EscalationRuleView) {
    if (!window.confirm(`Delete the rule “${rule.name}”?`)) return;
    try {
      await services.notificationSettings.deleteEscalationRule(rule.id);
      list.reload();
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  return (
    <div className="card flush">
      <p className="muted" style={{ margin: '1rem 1.1rem 0' }}>When work stays late, these rules pass it on. Every morning GrowthPlug Care checks each rule and tells the people you choose, once for each late item.</p>
      <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search rules…">
        <SelectField label="Status" value={filters['status'] ?? ''} onChange={(status) => setFilters({ ...filters, status })} options={ESCALATION_STATUS_FILTER_OPTIONS} />
        <SelectField label="When" value={filters['trigger'] ?? ''} onChange={(trigger) => setFilters({ ...filters, trigger })} placeholder="Any trigger" options={ESCALATION_TRIGGER_OPTIONS} />
        <button type="button" className="btn primary" onClick={() => setEditing('new')}>＋ Add rule</button>
      </ListToolbar>
      <DataTable
        loading={list.loading}
        rows={list.rows}
        rowKey={(row) => row.id}
        onRowClick={setEditing}
        emptyTitle="No escalation rules yet"
        columns={[
          { key: 'name', header: 'Rule', render: (row) => <><div className="cell-title">{row.name}</div><div className="cell-sub">{row.triggerLabel}</div></> },
          { key: 'after', header: 'After', render: (row) => (row.afterDays === 0 ? 'The day after it is due' : `${row.afterDays} ${row.afterDays === 1 ? 'day' : 'days'} late`) },
          { key: 'who', header: 'Who is told', render: whoIsTold },
          { key: 'status', header: 'Status', render: (row) => <StatusBadge tone={row.isActive ? 'g' : 'n'}>{row.isActive ? 'On' : 'Off'}</StatusBadge> },
          {
            key: 'actions',
            header: '',
            render: (row) => (
              <span className="row" onClick={(event) => event.stopPropagation()}>
                <CheckboxField label="On" checked={row.isActive} onChange={(checked) => setActive(row, checked)} />
                <button type="button" className="btn small" onClick={() => remove(row)}>Delete</button>
              </span>
            ),
          },
        ]}
      />
      <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      {editing ? <EscalationRulePanel rule={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={list.reload} /> : null}
    </div>
  );
}
