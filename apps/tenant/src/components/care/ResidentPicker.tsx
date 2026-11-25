'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ListToolbar, Paginator, usePaginatedList } from '@growthplug-care/shared-ui';
import type { CareResidentRef } from '@growthplug-care/shared-types';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { useCareHomeStore } from '../../store/care-home.store';

interface ResidentPickerProps {
  onObservation: (resident: CareResidentRef) => void;
  onAssessment: (resident: CareResidentRef) => void;
}

/** Finds the person you are with, then records for them. Only residents in homes where the user can record are listed. */
export function ResidentPicker({ onObservation, onAssessment }: ResidentPickerProps) {
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const canOpen = usePermission('clinical:view');
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', careHomeId: careHomeContext });
  const list = usePaginatedList<CareResidentRef>((query) => services.care.residents(query), filters);

  return (
    <div className="card flush">
      <div style={{ padding: '1rem 1rem 0' }}>
        <h3 style={{ margin: 0 }}>Who are you with?</h3>
        <p className="muted small-text">Find the resident to record their readings or an assessment.</p>
      </div>
      <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search by name or reference…" />
      {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
      {!list.rows.length && !list.loading ? <div className="empty"><strong>No residents found</strong></div> : null}
      <ul className="timeline" style={{ padding: '0 1rem' }}>
        {list.rows.map((resident) => (
          <li key={resident.id} style={{ alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 180 }}>
              <div className="cell-title">{resident.name}</div>
              <div className="cell-sub">{resident.reference} · {resident.careHomeName}{resident.roomName ? ` · ${resident.roomName}` : ''}</div>
            </div>
            <div className="row">
              <button type="button" className="btn primary" onClick={() => onObservation(resident)}>Record readings</button>
              <button type="button" className="btn" onClick={() => onAssessment(resident)}>Assessment</button>
              {canOpen ? <Link className="btn" href={`/care/residents/detail/?id=${resident.id}`}>Open</Link> : null}
            </div>
          </li>
        ))}
      </ul>
      <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
    </div>
  );
}
