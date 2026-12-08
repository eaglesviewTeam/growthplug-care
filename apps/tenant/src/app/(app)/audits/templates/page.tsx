'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { AuditTemplateSummary } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, PageHeader, Paginator, StatusFrom, TEMPLATE_STATUS_TONES, formatDate, toast, usePaginatedList } from '@growthplug-care/shared-ui';
import { TEMPLATE_STATUS_OPTIONS } from '../../../../constants/list-filters';
import { services } from '../../../../lib/api';
import { useOrganisationPermission } from '../../../../lib/usePermission';
import { messageOf } from '../../../../lib/validation';
import { AUDIT_TEMPLATE_TYPE_LABELS } from '../../../../constants/audits';

export default function TemplatesPage() {
  const router = useRouter();
  const canConfigure = useOrganisationPermission('audit:configure');
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', status: '' });
  const list = usePaginatedList<AuditTemplateSummary>((query) => services.audits.templates(query), filters);

  async function retire(template: AuditTemplateSummary) {
    try {
      await services.audits.archiveTemplate(template.id);
      toast('Template retired. Existing audits are not affected.');
      list.reload();
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  return (
    <>
      <PageHeader
        title="Audit templates"
        subtitle="The checklists your audits are built from."
        actions={<><Link href="/audits/" className="btn">Back to audits</Link>{canConfigure ? <Link href="/audits/templates/edit/" className="btn primary">＋ New template</Link> : null}</>}
      />
      <div className="card flush">
        <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search templates…" filters={[{ key: 'status', label: 'statuses', options: TEMPLATE_STATUS_OPTIONS }]} />
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          onRowClick={(row) => router.push(`/audits/templates/edit/?id=${row.id}`)}
          emptyTitle="No templates yet"
          emptyHint={canConfigure ? 'Create one to start scheduling audits.' : undefined}
          columns={[
            { key: 'name', header: 'Template', render: (row) => <><div className="cell-title">{row.name}</div><div className="cell-sub">{row.code} · version {row.version}{row.category ? ` · ${row.category}` : ''}</div></> },
            { key: 'questions', header: 'Questions', render: (row) => row.questionCount },
            { key: 'mark', header: 'Pass mark', render: (row) => `${row.passMark}%` },
            { key: 'type', header: 'Used for', render: (row) => AUDIT_TEMPLATE_TYPE_LABELS[row.auditType] ?? '—' },
            { key: 'used', header: 'Audits', render: (row) => row.auditCount },
            { key: 'status', header: 'Status', render: (row) => <StatusFrom map={TEMPLATE_STATUS_TONES} value={row.status} /> },
            { key: 'updated', header: 'Updated', render: (row) => formatDate(row.updatedAt) },
            { key: 'actions', header: '', render: (row) => (canConfigure && row.status !== 'ARCHIVED' ? <button type="button" className="btn small" onClick={(event) => { event.stopPropagation(); void retire(row); }}>Retire</button> : null) },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
    </>
  );
}
