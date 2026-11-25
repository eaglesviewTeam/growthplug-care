'use client';

import { useState } from 'react';
import { formatPounds, type BudgetLineView } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, Paginator, StatusFrom, usePaginatedList } from '@growthplug-care/shared-ui';
import { BUDGET_CATEGORY_OPTIONS, BUDGET_STATUS_TONES, MONTH_OPTIONS, WHOLE_ORGANISATION } from '../../constants/business';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { useCareHomeStore } from '../../store/care-home.store';
import { BudgetPanel } from './BudgetPanel';

const currentFinancialYear = () => {
  const now = new Date();
  return now.getUTCMonth() + 1 >= 4 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
};

export function BudgetsTab() {
  const homes = useCareHomeStore((state) => state.homes);
  const canEdit = usePermission('business:edit');
  const year = currentFinancialYear();
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', financialYear: String(year), careHomeId: '', category: '' });
  const [open, setOpen] = useState<BudgetLineView | 'new' | null>(null);
  const list = usePaginatedList<BudgetLineView>((query) => services.business.budgets(query), filters);

  return (
    <>
      <div className="card flush">
        <ListToolbar
          values={filters}
          onChange={setFilters}
          searchPlaceholder="Search budgets…"
          filters={[
            { key: 'financialYear', label: 'years', options: [year - 1, year, year + 1].map((value) => ({ value: String(value), label: `${value}/${String(value + 1).slice(2)}` })) },
            { key: 'careHomeId', label: 'homes', options: [{ value: WHOLE_ORGANISATION, label: 'Whole organisation' }, ...homes.map((home) => ({ value: home.id, label: home.name }))] },
            { key: 'category', label: 'headings', options: BUDGET_CATEGORY_OPTIONS },
          ]}
        >
          {canEdit ? <button type="button" className="btn primary" onClick={() => setOpen('new')}>＋ Add a budget</button> : null}
        </ListToolbar>
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          onRowClick={canEdit ? (row) => setOpen(row) : undefined}
          emptyTitle="No budgets yet"
          emptyHint={canEdit ? 'Add a budget for each heading you want to keep an eye on.' : undefined}
          columns={[
            { key: 'category', header: 'Heading', render: (row) => <><div className="cell-title">{row.category}</div><div className="cell-sub">{row.careHomeName ?? 'Whole organisation'}</div></> },
            { key: 'period', header: 'Period', render: (row) => <>{row.month ? MONTH_OPTIONS[row.month - 1].label : 'Whole year'}<div className="cell-sub">{row.financialYear}/{String(row.financialYear + 1).slice(2)}</div></> },
            { key: 'budget', header: 'Budget', render: (row) => formatPounds(row.budgetAmount) },
            { key: 'actual', header: 'Spent', render: (row) => <>{formatPounds(row.actualAmount)}<div className="cell-sub">{row.percentUsed === null ? '' : `${row.percentUsed}% used`}</div></> },
            { key: 'status', header: 'Status', render: (row) => <StatusFrom map={BUDGET_STATUS_TONES} value={row.status} /> },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
      {open ? <BudgetPanel line={open === 'new' ? undefined : open} financialYear={year} onClose={() => setOpen(null)} onSaved={list.reload} /> : null}
    </>
  );
}
