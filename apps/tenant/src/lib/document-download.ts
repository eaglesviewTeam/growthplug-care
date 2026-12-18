/** True when the file name says it is a PDF, which a browser can show in place. */
export const isPdfFile = (fileName: string | null | undefined): boolean => /\.pdf$/i.test(fileName ?? '');

/** Saves a fetched file with the given name. */
export function saveDocumentFile(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
