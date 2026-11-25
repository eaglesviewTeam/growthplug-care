'use client';

import Link from 'next/link';
import { Fragment, useMemo, useState } from 'react';
import type { GroupComparisonRow, GroupSections } from '@growthplug-care/shared-types';
import { COMPARISON_COLUMNS } from '../../constants/dashboard';
import type { ComparisonSortKey } from '../../interfaces/dashboard.interface';
import styles from './GroupCharts.module.css';

interface GroupComparisonTableProps {
  rows: GroupComparisonRow[];
  sections: GroupSections;
  isRegion: boolean;
}

function sortValue(row: GroupComparisonRow, key: ComparisonSortKey): number | string {
  if (key === 'name') return row.name.toLowerCase();
  const value = row[key];
  return value === null ? -1 : value;
}

/** Sortable comparison. On narrow screens each row becomes a card with the column name beside each figure. */
export function GroupComparisonTable({ rows, sections, isRegion }: GroupComparisonTableProps) {
  const [sortKey, setSortKey] = useState<ComparisonSortKey>('rank');
  const [descending, setDescending] = useState(false);
  const columns = COMPARISON_COLUMNS.filter((column) => column.section === null || sections[column.section]);

  const sorted = useMemo(() => {
    const copy = [...rows].sort((first, second) => {
      const left = sortValue(first, sortKey);
      const right = sortValue(second, sortKey);
      return left < right ? -1 : left > right ? 1 : 0;
    });
    return descending ? copy.reverse() : copy;
  }, [rows, sortKey, descending]);

  function choose(key: ComparisonSortKey) {
    if (key === sortKey) setDescending((current) => !current);
    else {
      setSortKey(key);
      setDescending(false);
    }
  }
  const arrow = (key: ComparisonSortKey) => (key === sortKey ? (descending ? '▼' : '▲') : '');
  const ariaSort = (key: ComparisonSortKey) => (key === sortKey ? (descending ? 'descending' : 'ascending') : 'none');
  const header = (key: ComparisonSortKey, label: string) => (
    <th scope="col" aria-sort={ariaSort(key)}>
      <button type="button" className={styles.sortButton} onClick={() => choose(key)}>{label} <span aria-hidden="true">{arrow(key)}</span></button>
    </th>
  );

  return (
    <table className={styles.compare}>
      <caption className="sr-only">{isRegion ? 'Regions' : 'Care homes'} compared, best performing first. Use the column buttons to sort.</caption>
      <thead>
        <tr>
          {header('rank', 'Rank')}
          {header('name', isRegion ? 'Region' : 'Care home')}
          {columns.map((column) => <Fragment key={column.key}>{header(column.key, column.header)}</Fragment>)}
        </tr>
      </thead>
      <tbody>
        {sorted.map((row) => (
          <tr key={row.id}>
            <td data-label="Rank" className={styles.rank}>{row.rank}</td>
            <td data-label={isRegion ? 'Region' : 'Care home'}>
              <strong>{row.name}</strong>
              <div className="cell-sub">{isRegion ? `${row.homeCount} ${row.homeCount === 1 ? 'home' : 'homes'}` : row.regionName ?? 'No region'}</div>
              {row.isUnderperforming ? (
                <>
                  <span className="badge r flag">Needs attention</span>
                  <ul className={styles.reasons}>{row.underperformanceReasons.map((reason) => <li key={reason.code}>{reason.message}</li>)}</ul>
                </>
              ) : null}
            </td>
            {columns.map((column) => {
              const text = column.format(row);
              const flagged = row.underperformanceReasons.some((reason) => reasonColumn(reason.code) === column.key);
              const href = column.href?.(row, isRegion);
              return (
                <td key={column.key} data-label={column.header} className={flagged ? styles.worse : undefined}>
                  {href && text !== 'Not available' ? <Link href={href}>{text}</Link> : text}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function reasonColumn(code: string): ComparisonSortKey | null {
  if (code === 'LOW_COMPLIANCE') return 'complianceScore';
  if (code === 'OVERDUE_ACTIONS') return 'overdueActions';
  if (code === 'LOW_TRAINING') return 'trainingCompliance';
  if (code === 'LOW_ACKNOWLEDGEMENT') return 'acknowledgementCompletion';
  return null;
}
