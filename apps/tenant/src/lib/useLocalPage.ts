import { useEffect, useState } from 'react';
import { LOCAL_PAGE_SIZE } from '../constants/pagination';

export interface LocalPage<T> {
  rows: T[];
  page: number;
  totalPages: number;
  totalItems: number;
  limit: number;
  setPage: (page: number) => void;
}

/**
 * Pages a list the screen already holds, so a long card shows a few rows at a time instead of growing the page.
 * Goes back to page 1 when the list changes length, such as after a filter.
 */
export function useLocalPage<T>(items: T[], limit: number = LOCAL_PAGE_SIZE): LocalPage<T> {
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(items.length / limit));
  useEffect(() => { setPage(1); }, [items.length]);
  const current = Math.min(page, totalPages);
  return { rows: items.slice((current - 1) * limit, current * limit), page: current, totalPages, totalItems: items.length, limit, setPage };
}
