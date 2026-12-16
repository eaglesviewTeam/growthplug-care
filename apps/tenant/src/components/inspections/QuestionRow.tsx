'use client';

import { useRef, useState } from 'react';
import type { AttachedEvidence, FrameworkQuestion, QuestionAnswer, QuestionResponse } from '@growthplug-care/shared-types';
import { TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { ACCEPTED_FILE_TYPES } from '../../constants/compliance';
import { ANSWER_CHOICES, EVIDENCE_STATUS_TONES } from '../../constants/cqc-ui';
import { EvidencePickerDialog } from '../attachments/EvidencePickerDialog';

interface QuestionRowProps {
  index: number;
  question: FrameworkQuestion;
  response: QuestionResponse;
  evidence: AttachedEvidence[];
  editable: boolean;
  requireEvidenceForYes: boolean;
  onAnswer: (answer: QuestionAnswer | null, comment?: string) => void;
  onUpload: (file: File) => void;
  onRemoveEvidence: (evidenceId: string) => void;
  onOpenEvidence: (evidence: AttachedEvidence) => void;
  /** Connects files that already live in Evidence Management. */
  onLinkEvidence: (evidenceIds: string[]) => void;
  onAddLink: (title: string, url: string) => void;
  onRemoveLink: (linkIndex: number) => void;
}

/** One question of an inspection item: Yes, No or N/A, a comment, and the evidence that backs a Yes. */
export function QuestionRow({ index, question, response, evidence, editable, requireEvidenceForYes, onAnswer, onUpload, onRemoveEvidence, onOpenEvidence, onLinkEvidence, onAddLink, onRemoveLink }: QuestionRowProps) {
  const [comment, setComment] = useState(response.comment ?? '');
  const fileInput = useRef<HTMLInputElement>(null);
  const [picking, setPicking] = useState(false);
  const [addingLink, setAddingLink] = useState(false);
  const [link, setLink] = useState({ title: '', url: '' });
  const links = response.links ?? [];
  const attached = response.evidenceIds.map((id) => evidence.find((entry) => entry.id === id)).filter((entry): entry is AttachedEvidence => !!entry);
  const needsEvidence = response.answer === 'YES' && !attached.length && !links.length;
  const submitLink = () => {
    if (!link.title.trim() || !/^https?:\/\//.test(link.url)) return toast('Give the link a name and start the address with https://', 'error');
    onAddLink(link.title.trim(), link.url.trim());
    setLink({ title: '', url: '' });
    setAddingLink(false);
  };

  return (
    <li className="question-row">
      <div className="row between" style={{ alignItems: 'flex-start' }}>
        <div className="grow">
          <strong>{index + 1}.</strong> {question.text}
          {question.evidenceRequirement ? <div className="cell-sub">Evidence: {question.evidenceRequirement}</div> : null}
        </div>
        <div className="seg" role="radiogroup" aria-label={`Answer to question ${index + 1}`} style={{ marginBottom: 0 }}>
          {ANSWER_CHOICES.map((choice) => (
            <button key={choice.value} type="button" role="radio" aria-checked={response.answer === choice.value} disabled={!editable} className={response.answer === choice.value ? 'on' : undefined} onClick={() => onAnswer(response.answer === choice.value ? null : choice.value, comment)}>{choice.label}</button>
          ))}
        </div>
      </div>
      {response.answer === 'YES' ? (
        <div className="row" style={{ gap: '.4rem', marginTop: '.4rem' }}>
          {attached.map((entry) => (
            <span key={entry.id} className="chip row" style={{ gap: '.3rem' }}>
              <button type="button" className="link-button" onClick={() => onOpenEvidence(entry)} title={`${entry.fileName}, ${EVIDENCE_STATUS_TONES[entry.status]?.label ?? entry.status}`}>{entry.title}</button>
              {editable ? <button type="button" className="link-button" aria-label={`Remove ${entry.title}`} onClick={() => onRemoveEvidence(entry.id)}>✕</button> : null}
            </span>
          ))}
          {links.map((entry, linkIndex) => (
            <span key={`${entry.url}-${linkIndex}`} className="chip row" style={{ gap: '.3rem' }}>
              <a href={entry.url} target="_blank" rel="noopener noreferrer">{entry.title}</a>
              {editable ? <button type="button" className="link-button" aria-label={`Remove ${entry.title}`} onClick={() => onRemoveLink(linkIndex)}>✕</button> : null}
            </span>
          ))}
          {editable ? (
            <>
              <input ref={fileInput} type="file" hidden accept={ACCEPTED_FILE_TYPES} aria-label="Attach evidence" onChange={(event) => { const file = event.target.files?.[0]; if (file) onUpload(file); event.target.value = ''; }} />
              <button type="button" className="btn small" onClick={() => fileInput.current?.click()}>＋ Upload evidence</button>
              <button type="button" className="btn small" onClick={() => setPicking(true)}>Connect existing</button>
              <button type="button" className="btn small" onClick={() => setAddingLink(true)}>＋ Add link</button>
            </>
          ) : null}
          {needsEvidence ? <span className={requireEvidenceForYes ? 'tone-r small-text' : 'muted small-text'}>{requireEvidenceForYes ? 'Evidence is needed for a Yes.' : 'Evidence earns extra points.'}</span> : null}
        </div>
      ) : null}
      {response.answer === 'YES' && addingLink ? (
        <div className="row" style={{ alignItems: 'flex-end', gap: '.5rem', flexWrap: 'wrap', marginTop: '.4rem' }}>
          <TextField label="Name" value={link.title} onChange={(title) => setLink({ ...link, title })} />
          <TextField label="Address" value={link.url} onChange={(url) => setLink({ ...link, url })} placeholder="https://" />
          <button type="button" className="btn small primary" onClick={submitLink}>Add</button>
        </div>
      ) : null}
      <EvidencePickerDialog open={picking} excludeIds={response.evidenceIds} onClose={() => setPicking(false)} onPick={(files) => onLinkEvidence(files.map((file) => file.id))} />
      {editable ? (
        <>
          <TextAreaField label="Comment" value={comment} onChange={setComment} rows={1} />
          {comment !== (response.comment ?? '') ? <button type="button" className="btn small" onClick={() => onAnswer(response.answer, comment)}>Save comment</button> : null}
        </>
      ) : response.comment ? <p className="small-text" style={{ margin: '.3rem 0 0' }}><span className="muted">Comment: </span>{response.comment}</p> : null}
    </li>
  );
}
