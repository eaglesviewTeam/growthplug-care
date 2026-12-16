import Link from 'next/link';
import type { CqcAssessmentDetail } from '@growthplug-care/shared-types';
import { formatDate } from '@growthplug-care/shared-ui';
import { ASSESSMENT_TYPE_LABELS, INSPECTION_CATEGORY_LABELS, RECURRENCE_LABELS } from '../../constants/cqc-ui';

/** Who is on the inspection and how it was set up: type, scope, repeats and what it is connected to. */
export function InspectionTeamCard({ detail }: { detail: CqcAssessmentDetail }) {
  const facts: Array<[string, React.ReactNode]> = [
    ['Type', ASSESSMENT_TYPE_LABELS[detail.type]],
    ['Scope', INSPECTION_CATEGORY_LABELS[detail.category]],
    ['Lead', detail.leadName],
    ['Members', detail.members.length ? detail.members.map((member) => member.name).join(', ') : 'None'],
    ['Reviewer', detail.reviewer ? `${detail.reviewer.name}${detail.reviewedByName ? ' (reviewed)' : ''}` : '—'],
    ['Approver', detail.approver?.name ?? '—'],
  ];
  if (detail.externalBody) facts.push(['Carried out by', detail.externalBody]);
  if (detail.recurrence) facts.push(['Repeats', `Every ${detail.recurrence.interval > 1 ? `${detail.recurrence.interval} ` : ''}${RECURRENCE_LABELS[detail.recurrence.frequency]}${detail.recurrence.interval > 1 ? 's' : ''}, ${detail.recurrence.occurrences} times`]);
  if (detail.connectedOutcome) facts.push(['Connected external inspection', <Link key="outcome" href={`/compliance/cqc/assessments/?group=EXTERNAL&outcome=${detail.connectedOutcome.id}`}>{detail.connectedOutcome.reference} {detail.connectedOutcome.name}</Link>]);
  if (detail.relatedAction) facts.push(['Follows up', <Link key="action" href={`/actions/detail/?id=${detail.relatedAction.id}`}>{detail.relatedAction.reference} {detail.relatedAction.title}</Link>]);
  if (detail.connectedAssessment) facts.push(['Connected to', <Link key="connected" href={`/compliance/cqc/assessments/detail/?id=${detail.connectedAssessment.id}`}>{detail.connectedAssessment.reference} {detail.connectedAssessment.name}</Link>]);
  if (detail.decidedAt) facts.push(['Approved', formatDate(detail.decidedAt)]);
  return (
    <div className="card">
      <dl className="grid auto" style={{ gap: '.8rem', margin: 0 }}>
        {facts.map(([label, value]) => <div key={label}><dt className="muted small-text">{label}</dt><dd style={{ margin: 0 }}><strong>{value}</strong></dd></div>)}
      </dl>
      {detail.reviewComments ? <p className="small-text" style={{ marginBottom: 0 }}><span className="muted">Reviewer’s comment: </span>{detail.reviewComments}</p> : null}
    </div>
  );
}
