import { services } from './api';

function saveBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** A blank CSV with the headings for one kind of record. */
export async function downloadImportTemplate(entity: string, fileName: string, withExample: boolean): Promise<void> {
  saveBlob(await services.imports.template(entity, withExample), fileName);
}

/** The rows that were not imported, with the reason for each, ready to correct and upload again. */
export async function downloadImportExceptions(batchId: string): Promise<void> {
  saveBlob(await services.imports.exceptions(batchId), `import-problems-${batchId.slice(0, 8)}.csv`);
}
