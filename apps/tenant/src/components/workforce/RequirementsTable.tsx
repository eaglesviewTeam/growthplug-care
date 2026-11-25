'use client';

import type { TrainingRequirementView } from '@growthplug-care/shared-types';
import { DataTable, StatusFrom, formatDate } from '@growthplug-care/shared-ui';
import { TRAINING_STATUS_TONES } from '../../constants/workforce';

/** Each course a person must keep in date, with where they stand. */
export function RequirementsTable({ requirements }: { requirements: TrainingRequirementView[] }) {
  return (
    <DataTable
      rows={requirements}
      rowKey={(row) => row.courseId}
      emptyTitle="No training is required"
      emptyHint="Courses appear here when their audience includes this person."
      columns={[
        { key: 'course', header: 'Course', render: (row) => <><div className="cell-title">{row.name}</div><div className="cell-sub">{row.code}{row.category ? ` · ${row.category}` : ''}</div></> },
        { key: 'status', header: 'State', render: (row) => <StatusFrom map={TRAINING_STATUS_TONES} value={row.status} /> },
        { key: 'done', header: 'Last completed', render: (row) => (row.completedAt ? formatDate(row.completedAt) : <span className="muted">Never</span>) },
        { key: 'expires', header: 'Expires', render: (row) => (row.expiresAt ? formatDate(row.expiresAt) : <span className="muted">No expiry</span>) },
      ]}
    />
  );
}
