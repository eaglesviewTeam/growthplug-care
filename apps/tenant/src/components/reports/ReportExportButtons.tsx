'use client';

import { useState } from 'react';
import type { ReportExportFormat } from '@growthplug-care/shared-types';
import { toast } from '@growthplug-care/shared-ui';
import { REPORT_EXPORT_BUTTONS } from '../../constants/reports';
import type { ReportFilterValues } from '../../interfaces/report.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';
import { saveBlob } from './report-download';

interface ReportExportButtonsProps {
  reportKey: string;
  filters: ReportFilterValues;
}

export function ReportExportButtons({ reportKey, filters }: ReportExportButtonsProps) {
  const [busy, setBusy] = useState<ReportExportFormat | null>(null);

  async function download(format: ReportExportFormat) {
    setBusy(format);
    try {
      const blob = await services.reports.exportFile(reportKey, format, filters);
      saveBlob(blob, `${reportKey}-${new Date().toISOString().slice(0, 10)}.${format}`);
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="row" style={{ gap: '.5rem', flexWrap: 'wrap' }}>
      {REPORT_EXPORT_BUTTONS.map((button) => (
        <button key={button.format} type="button" className="btn" disabled={busy !== null} onClick={() => download(button.format)} style={{ minHeight: 44 }}>
          {busy === button.format ? 'Preparing…' : `Download ${button.label}`}
        </button>
      ))}
    </div>
  );
}
