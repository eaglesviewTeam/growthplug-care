'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ListQuery, Paginated, PaginationMeta } from '@growthplug-care/shared-types';

const SEARCH_DEBOUNCE_MS = 300;

/** A filter a screen can bump to force a reload. It only drives the hook and is never sent to the API, which rejects unknown fields. */
const RELOAD_KEY = 'reloadKey';

export interface PaginatedList<T> {
  rows: T[];
  meta: PaginationMeta | null;
  loading: boolean;
  error: string | null;
  page: number;
  totalPages: number;
  totalItems: number;
  setPage: (page: number) => void;
  reload: () => void;
}

/**
 * Server-paginated list. Filter changes go back to page 1 and typing is debounced;
 * a late response from an older request never overwrites a newer one.
 */
export function usePaginatedList<T>(fetcher: (query: ListQuery) => Promise<Paginated<T>>, filters: Record<string, string>): PaginatedList<T> {
  const [rows, setRows] = useState<T[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPageState] = useState(1);
  const [version, setVersion] = useState(0);
  const latest = useRef(0);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  const filterKey = JSON.stringify(filters);

  useEffect(() => {
    setPageState(1);
  }, [filterKey]);

  useEffect(() => {
    const request = ++latest.current;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const query: Record<string, string> = JSON.parse(filterKey);
        delete query[RELOAD_KEY];
        const result = await fetcherRef.current({ ...query, page });
        if (request !== latest.current) return;
        setRows(result.data);
        setMeta(result.meta);
        setError(null);
        if (result.data.length === 0 && result.meta.page > 1) setPageState(result.meta.page - 1);
      } catch (caught) {
        if (request === latest.current) setError(caught instanceof Error ? caught.message : 'Could not load this list.');
      } finally {
        if (request === latest.current) setLoading(false);
      }
    }, filters['search'] ? SEARCH_DEBOUNCE_MS : 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterKey, page, version]);

  const reload = useCallback(() => setVersion((value) => value + 1), []);
  return { rows, meta, loading, error, page, totalPages: meta?.totalPages ?? 0, totalItems: meta?.totalItems ?? 0, setPage: setPageState, reload };
}
