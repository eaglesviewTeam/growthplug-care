'use client';

import type { ReactNode } from 'react';
import { Paginator } from '@growthplug-care/shared-ui';
import { LOCAL_PAGE_SIZE } from '../constants/pagination';
import { useLocalPage } from '../lib/useLocalPage';

/** Shows a long list a few rows at a time, with page buttons under it once there is more than one page. */
export function Paged<T>({ items, limit = LOCAL_PAGE_SIZE, children }: { items: T[]; limit?: number; children: (rows: T[]) => ReactNode }) {
  const list = useLocalPage(items, limit);
  return (
    <>
      {children(list.rows)}
      {items.length > limit ? <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.limit} onPageChange={list.setPage} /> : null}
    </>
  );
}
