import type { ComplianceAssignmentDetail } from '@growthplug-care/shared-types';
import { APPROVAL_STATUS_TONES, COMPLIANCE_STATUS_TONES, RISK_LEVEL_TONES, StatusBadge, StatusFrom } from '@growthplug-care/shared-ui';

/**
 * The official position beside the latest submission. The register shows the last approved status, so a review that
 * is still waiting for approval never changes the organisation's compliance position.
 */
export function RequirementPositionCard({ detail }: { detail: ComplianceAssignmentDetail }) {
  const latest = detail.reviews[0];
  const pending = detail.reviews.find((review) => review.approvalStatus === 'PENDING');
  return (
    <div className="card">
      <h3>Compliance position</h3>
      <dl className="mapping-list">
        <div><dt>Approved compliance status</dt><dd><StatusFrom map={COMPLIANCE_STATUS_TONES} value={detail.row.status} /></dd></div>
        <div>
          <dt>Latest submitted assessment</dt>
          <dd>{latest ? <StatusFrom map={COMPLIANCE_STATUS_TONES} value={latest.newStatus} /> : <span className="muted">None yet</span>}</dd>
        </div>
        <div>
          <dt>Review approval status</dt>
          <dd>{pending ? <StatusBadge tone="b">Waiting for approval</StatusBadge> : latest ? <StatusFrom map={APPROVAL_STATUS_TONES} value={latest.approvalStatus} /> : <span className="muted">No review submitted</span>}</dd>
        </div>
        <div><dt>Risk level</dt><dd><StatusFrom map={RISK_LEVEL_TONES} value={detail.row.riskLevel} /></dd></div>
      </dl>
      {pending ? <p className="muted small-text" style={{ marginBottom: 0 }}>The register keeps showing the approved status until this review is approved.</p> : null}
    </div>
  );
}
