'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { ComplianceReviewView } from '@growthplug-care/shared-types';
import { ACTION_STATUS_TONES, APPROVAL_STATUS_TONES, COMPLIANCE_STATUS_TONES, StatusFrom, formatDate } from '@growthplug-care/shared-ui';
import { Paged } from '../Paged';
import { EvidenceList } from './EvidenceList';

/** Every past assessment, newest first. Earlier reviews are never overwritten. */
export function ReviewHistory({ reviews, onRaiseAction }: { reviews: ComplianceReviewView[]; onRaiseAction?: (review: ComplianceReviewView) => void }) {
  const [openId, setOpenId] = useState<string | null>(null);
  if (!reviews.length) return <p className="muted" style={{ margin: 0 }}>No reviews yet. The first one will appear here once submitted.</p>;
  return (
    <Paged items={reviews}>{(page) => (
    <ul className="timeline">
      {page.map((review) => (
        <li key={review.id} style={{ flexDirection: 'column', gap: '.4rem' }}>
          <div className="row between">
            <div className="row">
              <strong>{formatDate(review.reviewDate)}</strong>
              <StatusFrom map={COMPLIANCE_STATUS_TONES} value={review.newStatus} />
              <StatusFrom map={APPROVAL_STATUS_TONES} value={review.approvalStatus} />
            </div>
            <span className="cell-sub">by {review.reviewerName}{review.reviewPeriod ? ` · ${review.reviewPeriod}` : ''}</span>
          </div>
          {review.comments ? <div>{review.comments}</div> : null}
          {review.identifiedIssues ? <div className="small-text"><span className="muted">Identified issues: </span>{review.identifiedIssues}</div> : null}
          {review.recommendedActions ? <div className="small-text"><span className="muted">Recommended actions: </span>{review.recommendedActions}</div> : null}
          {review.nextReviewDate ? <div className="cell-sub">Next review proposed for {formatDate(review.nextReviewDate)}</div> : null}
          {review.approvedByName ? (
            <div className="cell-sub">
              {review.approvalStatus === 'APPROVED' ? 'Approved' : 'Returned'} by {review.approvedByName} on {formatDate(review.approvedAt)}
              {review.approvalComments ? ` — “${review.approvalComments}”` : ''}
            </div>
          ) : null}
          {review.actions.length ? (
            <div className="row small-text" style={{ gap: '.5rem' }}>
              <span className="muted">Corrective action:</span>
              {review.actions.map((action) => <Link key={action.id} href={`/actions/detail/?id=${action.id}`}>{action.reference} <StatusFrom map={ACTION_STATUS_TONES} value={action.status} /></Link>)}
            </div>
          ) : onRaiseAction && review.approvalStatus === 'APPROVED' && ['NON_COMPLIANT', 'PARTIALLY_COMPLIANT'].includes(review.newStatus) ? (
            <button type="button" className="btn small" style={{ alignSelf: 'flex-start' }} onClick={() => onRaiseAction(review)}>Raise a corrective action</button>
          ) : null}
          {review.evidenceCount ? (
            <>
              <button type="button" className="btn small" style={{ alignSelf: 'flex-start' }} onClick={() => setOpenId(openId === review.id ? null : review.id)} aria-expanded={openId === review.id}>
                {openId === review.id ? 'Hide' : 'Show'} {review.evidenceCount} file{review.evidenceCount === 1 ? '' : 's'}
              </button>
              {openId === review.id ? <EvidenceList entityType="ComplianceReview" entityId={review.id} /> : null}
            </>
          ) : null}
        </li>
      ))}
    </ul>
    )}</Paged>
  );
}
