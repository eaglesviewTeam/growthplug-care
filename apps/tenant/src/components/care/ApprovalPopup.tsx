'use client';

import { ModalDialog } from '@growthplug-care/shared-ui';
import { CarePlanDetailView } from './CarePlanDetailView';
import { CareResponseReview } from './CareResponseReview';

/** Where an approval's link points: a completed form or a care plan, shown in a popup so the list stays behind it. */
export function approvalTarget(link: string): { kind: 'response' | 'plan'; id: string } | null {
  const id = new URLSearchParams(link.split('?')[1] ?? '').get('id');
  if (!id) return null;
  if (link.startsWith('/care/responses/')) return { kind: 'response', id };
  if (link.startsWith('/care/plans/detail/')) return { kind: 'plan', id };
  return null;
}

export function ApprovalPopup({ target, onClose, onChanged }: { target: { kind: 'response' | 'plan'; id: string }; onClose: () => void; onChanged: () => void }) {
  return (
    <ModalDialog open wide title={target.kind === 'response' ? 'Completed form' : 'Care plan'} onClose={onClose}>
      {target.kind === 'response' ? <CareResponseReview id={target.id} onDecided={onChanged} /> : <CarePlanDetailView id={target.id} embedded onChanged={onChanged} />}
    </ModalDialog>
  );
}
