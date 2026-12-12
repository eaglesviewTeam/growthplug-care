import type { ShiftOverviewRolesProps } from '../../interfaces/shift-overview.interface';

/** How many people hold each job title, and how many of them are working or on duty now. */
export function ShiftOverviewRoles({ roles }: ShiftOverviewRolesProps) {
  return (
    <div className="card flush" style={{ marginTop: '1rem' }}>
      <h3 style={{ margin: '1rem 1rem 0' }}>Staff by role</h3>
      <table className="table">
        <thead><tr><th>Role</th><th>Staff</th><th>Rostered in this period</th><th>On duty now</th></tr></thead>
        <tbody>
          {roles.length ? roles.map((row) => <tr key={row.role}><td>{row.role}</td><td>{row.employees}</td><td>{row.rostered}</td><td>{row.onDuty}</td></tr>) : <tr><td colSpan={4} className="muted">No staff to show.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
