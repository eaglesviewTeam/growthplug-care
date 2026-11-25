import type { ManagementReportDraft } from '@growthplug-care/shared-types';
import { services } from '../../lib/api';

/** Asks the server to render the draft the person is looking at (nothing is stored), then saves the file. */
export async function downloadReportPdf(draft: ManagementReportDraft): Promise<void> {
  const rendered = await services.intelligence.reports.pdf({ title: draft.title, scopeLabel: draft.scopeLabel, sections: draft.sections, references: draft.references });
  const bytes = Uint8Array.from(atob(rendered.contentBase64), (character) => character.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = rendered.fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** The draft as plain text for pasting into an email or document. */
export function reportAsText(draft: ManagementReportDraft): string {
  const parts = [`${draft.title} (DRAFT)`, draft.scopeLabel, ''];
  for (const section of draft.sections) {
    parts.push(section.heading.toUpperCase(), section.body);
    for (const figure of section.figures) parts.push(`  - ${figure.label}: ${figure.value}`);
    parts.push('');
  }
  return parts.join('\n').trim();
}
