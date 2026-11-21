import type { DataTableProps } from '../interfaces/ui.interface';

export function DataTable<Row>({ columns, rows, loading, rowKey, onRowClick, emptyTitle = 'Nothing here yet', emptyHint }: DataTableProps<Row>) {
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
  return (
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
  );
}
