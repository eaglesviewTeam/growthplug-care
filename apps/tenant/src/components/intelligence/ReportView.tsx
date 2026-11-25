'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { ManagementReportDraft } from '@growthplug-care/shared-types';
import { formatDateTime, toast } from '@growthplug-care/shared-ui';
import { messageOf } from '../../lib/validation';
import { AiNotice } from './AiNotice';
import { downloadReportPdf, reportAsText } from './download-report-pdf';

/** A drafted report, clearly marked as a draft, with the records behind it, a copy button and a PDF. */
export function ReportView({ draft }: { draft: ManagementReportDraft }) {
  const [busy, setBusy] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(reportAsText(draft));
      toast('Copied. Paste it into an email or document.');
    } catch {
      toast('Your browser would not let us copy. Select the text instead.', 'error');
    }
  }

  async function pdf() {
    setBusy(true);
    try {
      await downloadReportPdf(draft);
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="card" aria-label={draft.title}>
      <div className="alert a" role="note" style={{ marginBottom: '1rem' }}><strong>DRAFT FOR REVIEW.</strong> This has not been saved. Check every figure against the linked records before using it.</div>
      <AiNotice templateMode={draft.provider === 'template'} />
      <div className="row between" style={{ flexWrap: 'wrap', gap: '.5rem' }}>
        <div><h2 style={{ margin: 0 }}>{draft.title}</h2><div className="cell-sub">{draft.scopeLabel} · {formatDateTime(draft.generatedAt)}</div></div>
        <div className="row" style={{ gap: '.5rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn" onClick={copy}>Copy as text</button>
          <button type="button" className="btn primary" onClick={pdf} disabled={busy}>{busy ? 'Preparing…' : 'Download PDF'}</button>
        </div>
      </div>
      {draft.sections.map((section) => (
        <section key={section.heading} style={{ marginTop: '1.25rem' }}>
          <h3>{section.heading}</h3>
          <p>{section.body}</p>
          {section.figures.length ? (
            <dl className="row" style={{ gap: '.5rem 1.5rem', flexWrap: 'wrap', margin: 0 }}>
              {section.figures.map((figure) => (
                <div key={figure.label} style={{ minWidth: 140 }}>
                  <dt className="cell-sub">{figure.label}</dt>
                  <dd style={{ margin: 0, fontWeight: 700 }}>{figure.link ? <Link href={figure.link}>{figure.value}</Link> : figure.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </section>
      ))}
      {draft.references.length ? (
        <section style={{ marginTop: '1.25rem' }}>
          <h3>Where to check the figures</h3>
          <ul>{draft.references.map((reference) => <li key={reference.link}><Link href={reference.link}>{reference.label}</Link></li>)}</ul>
        </section>
      ) : null}
    </article>
  );
}
