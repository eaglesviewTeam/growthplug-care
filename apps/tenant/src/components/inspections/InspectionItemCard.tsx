'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { AttachedEvidence, CqcAssessmentItemView, CqcRating, CqcScoringRules, QuestionAnswer } from '@growthplug-care/shared-types';
import { ACTION_STATUS_TONES, SelectField, StatusBadge, StatusFrom, TextAreaField, TextField } from '@growthplug-care/shared-ui';
import { CQC_RATING_OPTIONS } from '../../constants/cqc';
import { RatingBadge } from '../compliance/CqcPerformanceCard';
import { QuestionRow } from './QuestionRow';

export interface ItemHandlers {
  answer: (item: CqcAssessmentItemView, index: number, answer: QuestionAnswer | null, comment?: string) => void;
  upload: (item: CqcAssessmentItemView, index: number, file: File) => void;
  removeEvidence: (item: CqcAssessmentItemView, index: number, evidenceId: string) => void;
  linkEvidence: (item: CqcAssessmentItemView, index: number, evidenceIds: string[]) => void;
  addLink: (item: CqcAssessmentItemView, index: number, title: string, url: string) => void;
  removeLink: (item: CqcAssessmentItemView, index: number, linkIndex: number) => void;
  override: (item: CqcAssessmentItemView, rating: CqcRating, reason: string) => void;
  clearOverride: (item: CqcAssessmentItemView) => void;
  comments: (item: CqcAssessmentItemView, comments: string) => void;
  raiseAction: (item: CqcAssessmentItemView, title: string) => void;
  openEvidence: (evidence: AttachedEvidence) => void;
}

interface InspectionItemCardProps {
  item: CqcAssessmentItemView;
  scoring: CqcScoringRules;
  editable: boolean;
  canRaiseActions: boolean;
  /** Improvement actions are raised once the inspection is approved (automatically below Good), or by hand for Good. */
  approved: boolean;
  handlers: ItemHandlers;
}

/** One framework item: its questions with answers and evidence, the points score, and the rating it gives. */
export function InspectionItemCard({ item, scoring, editable, canRaiseActions, approved, handlers }: InspectionItemCardProps) {
  const [overriding, setOverriding] = useState(false);
  const [overrideRating, setOverrideRating] = useState<string>(item.rating ?? '');
  const [overrideReason, setOverrideReason] = useState(item.overrideReason ?? '');
  const [comments, setComments] = useState(item.comments ?? '');
  const [actionTitle, setActionTitle] = useState('');
  const { calculated } = item;
  const canRaise = canRaiseActions && approved && !item.action && !!item.rating && item.rating !== 'OUTSTANDING';

  return (
    <div className="card">
      <div className="row between" style={{ alignItems: 'flex-start' }}>
        <div className="grow">
          <strong>{item.reference}</strong> {item.title}
          <div className="cell-sub">{item.itemKind === 'STATEMENT' ? 'Quality statement' : 'KLOE'} · version {item.sourceVersion}{item.regulations.length ? ' · ' : ''}{item.regulations.map((regulation) => <Link key={regulation.id} href={`/compliance/cqc/regulations/detail/?id=${regulation.id}`} style={{ marginRight: '.4rem' }}>{regulation.reference}</Link>)}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          {item.rating ? <RatingBadge rating={item.rating} /> : <StatusBadge tone="n">Not rated</StatusBadge>}
          <div className="cell-sub">{calculated.score === null ? 'No score yet' : `${calculated.score}% · ${calculated.earned} of ${calculated.available} points`}{item.ratingOverridden ? ' · overridden' : ''}</div>
        </div>
      </div>
      {item.description ? <p className="muted small-text" style={{ marginBottom: 0 }}>{item.description}</p> : null}
      {item.expectedOutcomes ? <p className="small-text" style={{ marginBottom: 0 }}><span className="muted">Expected outcome: </span>{item.expectedOutcomes}</p> : null}
      {item.breachIndicators.length ? <div className="small-text" style={{ marginTop: '.4rem' }}><span className="muted">What a breach can look like: </span><span className="tag-list" style={{ display: 'inline-flex' }}>{item.breachIndicators.map((tag) => <StatusBadge key={tag} tone="r">{tag}</StatusBadge>)}</span></div> : null}

      {item.questions.length ? (
        <ol className="question-list">
          {item.questions.map((question, index) => (
            <QuestionRow
              key={`${index}-${item.responses[index]?.answer ?? ''}-${item.responses[index]?.evidenceIds.length ?? 0}-${item.responses[index]?.links?.length ?? 0}`}
              index={index}
              question={question}
              response={item.responses[index] ?? { answer: null, comment: null, evidenceIds: [] }}
              evidence={item.evidence}
              editable={editable}
              requireEvidenceForYes={scoring.requireEvidenceForYes}
              onAnswer={(answer, comment) => handlers.answer(item, index, answer, comment)}
              onUpload={(file) => handlers.upload(item, index, file)}
              onRemoveEvidence={(evidenceId) => handlers.removeEvidence(item, index, evidenceId)}
              onOpenEvidence={handlers.openEvidence}
              onLinkEvidence={(evidenceIds) => handlers.linkEvidence(item, index, evidenceIds)}
              onAddLink={(title, url) => handlers.addLink(item, index, title, url)}
              onRemoveLink={(linkIndex) => handlers.removeLink(item, index, linkIndex)}
            />
          ))}
        </ol>
      ) : <p className="muted small-text">This item has no questions. Rate it by overriding.</p>}

      {item.ratingOverridden && item.overrideReason ? <div className="alert b" style={{ marginTop: '.8rem', marginBottom: 0 }}><span><strong>Rating set by hand:</strong> {item.overrideReason}</span></div> : null}
      {editable && scoring.allowOverride ? (
        overriding ? (
          <div className="form-grid" style={{ marginTop: '.8rem' }}>
            <SelectField label="Rating" value={overrideRating} onChange={setOverrideRating} options={CQC_RATING_OPTIONS} placeholder="Choose…" />
            <TextField label="Why?" value={overrideReason} onChange={setOverrideReason} required />
            <div className="row">
              <button type="button" className="btn small primary" disabled={!overrideRating || overrideReason.trim().length < 3} onClick={() => { handlers.override(item, overrideRating as CqcRating, overrideReason); setOverriding(false); }}>Save rating</button>
              <button type="button" className="btn small" onClick={() => setOverriding(false)}>Cancel</button>
            </div>
          </div>
        ) : (
          <div className="row" style={{ marginTop: '.8rem' }}>
            <button type="button" className="btn small" onClick={() => setOverriding(true)}>Override the rating</button>
            {item.ratingOverridden ? <button type="button" className="btn small" onClick={() => handlers.clearOverride(item)}>Use the calculated rating</button> : null}
          </div>
        )
      ) : null}

      {editable ? (
        <>
          <TextAreaField label="Notes on this item" value={comments} onChange={setComments} rows={2} />
          {comments !== (item.comments ?? '') ? <button type="button" className="btn small" onClick={() => handlers.comments(item, comments)}>Save notes</button> : null}
        </>
      ) : item.comments ? <p className="small-text"><span className="muted">Notes: </span>{item.comments}</p> : null}

      {item.action ? (
        <p className="small-text" style={{ marginBottom: 0 }}>Improvement action <Link href={`/actions/detail/?id=${item.action.id}`}>{item.action.reference}</Link> <StatusFrom map={ACTION_STATUS_TONES} value={item.action.status} /></p>
      ) : canRaise ? (
        <div className="row" style={{ marginTop: '.6rem' }}>
          <TextField label={item.rating === 'GOOD' ? 'Action to reach Outstanding (optional)' : 'Action title (optional)'} value={actionTitle} onChange={setActionTitle} />
          <button type="button" className="btn small" onClick={() => handlers.raiseAction(item, actionTitle)}>＋ Raise an improvement action</button>
        </div>
      ) : null}
    </div>
  );
}
