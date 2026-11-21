'use client';

import type { ListToolbarProps, PageHeaderProps, PaginatorProps } from '../interfaces/ui.interface';

export function ListToolbar({ values, onChange, searchPlaceholder = 'Search…', filters = [], children }: ListToolbarProps) {
  const set = (key: string, value: string) => onChange({ ...values, [key]: value });
  return (
    <div className="toolbar" role="search">
      <input type="search" aria-label="Search" placeholder={searchPlaceholder} value={values['search'] ?? ''} onChange={(event) => set('search', event.target.value)} style={{ flex: 1 }} />
      {filters.map((filter) => (
        <select key={filter.key} aria-label={filter.label} value={values[filter.key] ?? ''} onChange={(event) => set(filter.key, event.target.value)} style={{ width: 'auto' }}>
          <option value="">{`All ${filter.label}`}</option>
          {filter.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      ))}
      {children}
    </div>
  );
}

export function Paginator({ page, totalPages, totalItems, limit, onPageChange }: PaginatorProps) {
  if (totalItems === 0) return null;
  const first = (page - 1) * (limit ?? 20) + 1;
  const last = Math.min(totalItems, page * (limit ?? 20));
  return (
    <nav className="pager" aria-label="Pagination">
      <span className="muted small-text">{`Showing ${first}–${last} of ${totalItems}`}</span>
      <div className="row">
        <button type="button" className="btn small" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>Previous</button>
        <span className="small-text">{`Page ${page} of ${Math.max(totalPages, 1)}`}</span>
        <button type="button" className="btn small" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>Next</button>
      </div>
    </nav>
  );
}

export function PageHeader({ title, subtitle, actions }: PageHeaderProps) {
  return (
    <div className="page-header">
      <div className="grow">
        <h1>{title}</h1>
        {subtitle ? <p className="sub">{subtitle}</p> : null}
      </div>
      {actions ? <div className="row">{actions}</div> : null}
    </div>
  );
}
