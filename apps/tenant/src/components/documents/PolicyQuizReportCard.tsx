import type { PolicyQuizReport } from '@growthplug-care/shared-types';

/** How the quiz went and which parts of the policy to read again. */
export function PolicyQuizReportCard({ report }: { report: PolicyQuizReport }) {
  return (
    <section className="card" aria-label="Your quiz report" style={{ marginTop: '.8rem' }}>
      <h3 style={{ marginTop: 0 }}>Your quiz report</h3>
      <p style={{ marginTop: 0 }}>{report.summary}</p>
      {report.sections.length ? (
        <>
          <strong>Read these parts of the policy again</strong>
          <ul className="plain-list" style={{ margin: '.3rem 0 0' }}>
            {report.sections.map((section) => <li key={section.topic}><strong>{section.topic}</strong><div className="cell-sub">{section.reason}</div></li>)}
          </ul>
        </>
      ) : null}
      <p className="cell-sub" style={{ marginBottom: 0 }}>{report.source === 'ai' ? 'Written by AI from the policy and your answers.' : 'Worked out from the questions you missed.'}</p>
    </section>
  );
}
