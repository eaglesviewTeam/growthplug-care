'use client';

import { useState } from 'react';
import type { ComplaintCreated, ComplimentDetail } from '@growthplug-care/shared-types';
import { LogComplaintPanel } from '../complaints/LogComplaintPanel';
import { ComplimentPanel } from './ComplimentPanel';

type FeedbackKind = 'COMPLIMENT' | 'COMPLAINT';

interface RecordFeedbackPanelProps {
  initialKind: FeedbackKind;
  onClose: () => void;
  onCompliment: (saved: ComplimentDetail) => void;
  onComplaint: (created: ComplaintCreated, canOpen: boolean) => void;
}

/** One "record feedback" form: the first question is whether it is a compliment or a complaint. */
export function RecordFeedbackPanel({ initialKind, onClose, onCompliment, onComplaint }: RecordFeedbackPanelProps) {
  const [kind, setKind] = useState<FeedbackKind>(initialKind);
  const chooser = (
    <div className="field">
      <span className="label">Type of feedback</span>
      <div className="seg" role="group" aria-label="Type of feedback">
        <button type="button" className={kind === 'COMPLIMENT' ? 'on' : undefined} aria-pressed={kind === 'COMPLIMENT'} onClick={() => setKind('COMPLIMENT')}>Compliment</button>
        <button type="button" className={kind === 'COMPLAINT' ? 'on' : undefined} aria-pressed={kind === 'COMPLAINT'} onClick={() => setKind('COMPLAINT')}>Complaint</button>
      </div>
    </div>
  );
  return kind === 'COMPLIMENT'
    ? <ComplimentPanel header={chooser} onClose={onClose} onSaved={onCompliment} />
    : <LogComplaintPanel header={chooser} onClose={onClose} onLogged={onComplaint} />;
}
