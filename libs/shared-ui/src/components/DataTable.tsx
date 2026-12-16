'use client';

import { useEffect, useState } from 'react';
import type { DataTableProps } from '../interfaces/ui.interface';
import { readTableView, writeTableView, type TableViewPreference } from '../lib/preferences';

const TABLE_VIEW_EVENT = 'growthplug-care-table-view';

/** The same table as a list or as cards. The choice is shared by every table and remembered on this device. */
export function DataTable<Row>({ columns, rows, loading, rowKey, onRowClick, emptyTitle = 'Nothing here yet', emptyHint, hideViewToggle }: DataTableProps<Row>) {
  const [view, setView] = useState<TableViewPreference>('list');

  useEffect(() => {
    setView(readTableView());
    const sync = () => setView(readTableView());
    window.addEventListener(TABLE_VIEW_EVENT, sync);
    return () => window.removeEventListener(TABLE_VIEW_EVENT, sync);
  }, []);

  function choose(next: TableViewPreference) {
    writeTableView(next);
    setView(next);
    window.dispatchEvent(new Event(TABLE_VIEW_EVENT));
  }

  if (loading && !rows.length) {
    return (
      <div className="stack" style={{ padding: '1.1rem' }} aria-busy="true" aria-label="Loading">
        {[0, 1, 2, 3].map((index) => <div key={index} className="skeleton" style={{ height: 38 }} />)}
      </div>
    );
  }
  if (!rows.length) {
    return (
      <div className="empty">
        <strong>{emptyTitle}</strong>
        {emptyHint ? <div>{emptyHint}</div> : null}
      </div>
    );
  }
  const [titleColumn, ...detailColumns] = columns;
  return (
    <>
      {hideViewToggle ? null : (
        <div className="view-toggle" role="group" aria-label="How to show this list">
          <button type="button" className={view === 'list' ? 'active' : undefined} aria-pressed={view === 'list'} onClick={() => choose('list')}>List</button>
          <button type="button" className={view === 'cards' ? 'active' : undefined} aria-pressed={view === 'cards'} onClick={() => choose('cards')}>Cards</button>
        </div>
      )}
      {view === 'cards' && !hideViewToggle ? (
        <div className="card-view" style={{ opacity: loading ? 0.6 : 1 }}>
          {rows.map((row) => (
            <article
              key={rowKey(row)}
              className={`card-view-item${onRowClick ? ' clickable' : ''}`}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              onKeyDown={onRowClick ? (event) => event.key === 'Enter' && onRowClick(row) : undefined}
              tabIndex={onRowClick ? 0 : undefined}
            >
              <div className="card-view-title">{titleColumn.render(row)}</div>
              {detailColumns.map((column) => (
                <div key={column.key} className="card-view-line">
                  {column.header ? <span className="card-view-label">{column.header}</span> : null}
                  <span className="card-view-value">{column.render(row)}</span>
                </div>
              ))}
            </article>
          ))}
        </div>
      ) : (
        <div className="table-wrap" style={{ opacity: loading ? 0.6 : 1 }}>
          <table className="responsive-table">
            <thead>
              <tr>{columns.map((column) => <th key={column.key} scope="col">{column.header}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={rowKey(row)}
                  className={onRowClick ? 'clickable' : undefined}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  onKeyDown={onRowClick ? (event) => event.key === 'Enter' && onRowClick(row) : undefined}
                  tabIndex={onRowClick ? 0 : undefined}
                >
                  {columns.map((column) => <td key={column.key} data-label={column.header}>{column.render(row)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
