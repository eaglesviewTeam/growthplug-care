'use client';

import { useRef, useState } from 'react';
import { FIXED_ANSWER_OPTIONS, RATING_SCALE_LABELS, RATING_SCALE_MAX, type AuditQuestionView, type EvidenceView } from '@growthplug-care/shared-types';
import { formatFileSize, toast } from '@growthplug-care/shared-ui';
import { ACCEPTED_FILE_TYPES } from '../../constants/compliance';
import type { AnswerDraft } from '../../interfaces/audit.interface';
import { services } from '../../lib/api';
import { downloadEvidence } from '../../lib/download';
import { messageOf } from '../../lib/validation';
import { SignaturePad } from './SignaturePad';

interface QuestionInputProps {
  auditId: string;
  question: AuditQuestionView;
  number: number;
  answer: AnswerDraft;
  files: Map<string, EvidenceView>;
  missing: boolean;
  disabled: boolean;
  onChange: (answer: AnswerDraft) => void;
  onUploaded: (file: EvidenceView) => void;
}

function parseList(value: string): string[] {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** One question as the auditor sees it: big tap targets for the answer, then comment and evidence. */
export function QuestionInput({ auditId, question, number, answer, files, missing, disabled, onChange, onUploaded }: QuestionInputProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const fixed = FIXED_ANSWER_OPTIONS[question.answerType];
  const showFiles = question.evidenceRequired || question.answerType === 'FILE';
  const set = (changes: Partial<AnswerDraft>) => onChange({ ...answer, ...changes });
  const name = `question-${question.id}`;

  async function upload(file: File) {
    const form = new FormData();
    form.append('title', question.text.slice(0, 150));
    form.append('linkedEntityType', 'Audit');
    form.append('linkedEntityId', auditId);
    form.append('file', file);
    setUploading(true);
    try {
      const saved = await services.evidence.upload(form);
      onUploaded(saved);
      set({ evidenceIds: [...answer.evidenceIds, saved.id] });
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  }

  const choice = (value: string, label: string, input: 'radio' | 'checkbox', checked: boolean, toggle: () => void) => (
    <label key={value} className="card" style={{ display: 'flex', gap: '.6rem', alignItems: 'center', padding: '.6rem .9rem', cursor: disabled ? 'default' : 'pointer', borderColor: checked ? 'var(--primary)' : undefined, background: checked ? 'var(--primary-soft)' : undefined }}>
      <input type={input} name={name} checked={checked} disabled={disabled} onChange={toggle} style={{ width: 22, height: 22 }} />
      {label}
    </label>
  );

  return (
    <fieldset style={{ border: '1px solid var(--border)', borderColor: missing ? 'var(--red)' : undefined, borderRadius: 14, padding: '1rem', margin: 0 }}>
      <legend style={{ fontWeight: 600, padding: '0 .4rem' }}>
        {number}. {question.text}{question.required ? ' *' : ''}
        {question.isCritical ? <span className="badge r" style={{ marginLeft: '.5rem' }}>Critical</span> : null}
      </legend>
      {question.guidance ? <p className="muted small-text" style={{ marginTop: 0 }}>{question.guidance}</p> : null}
      {missing ? <p className="error" role="alert" style={{ color: 'var(--red)', margin: '0 0 .5rem' }}>This needs an answer.</p> : null}
      {fixed ? <div className="row">{fixed.map((option) => choice(option.value, option.label, 'radio', answer.value === option.value, () => set({ value: option.value })))}</div> : null}
      {question.answerType === 'SINGLE_CHOICE' ? <div className="stack" style={{ gap: '.4rem' }}>{question.options?.map((option) => choice(option.label, option.label, 'radio', answer.value === option.label, () => set({ value: option.label })))}</div> : null}
      {question.answerType === 'MULTIPLE_CHOICE' ? (
        <div className="stack" style={{ gap: '.4rem' }}>
          {question.options?.map((option) => {
            const picked = parseList(answer.value);
            return choice(option.label, option.label, 'checkbox', picked.includes(option.label), () => set({ value: JSON.stringify(picked.includes(option.label) ? picked.filter((entry) => entry !== option.label) : [...picked, option.label]) }));
          })}
        </div>
      ) : null}
      {question.answerType === 'RATING_SCALE' ? (
        <div className="row">
          {Array.from({ length: RATING_SCALE_MAX }, (_, index) => index + 1).map((rating) => choice(String(rating), `${rating} – ${RATING_SCALE_LABELS[rating]}`, 'radio', answer.value === String(rating), () => set({ value: String(rating) })))}
        </div>
      ) : null}
      {question.answerType === 'SIGNATURE' ? <SignaturePad label={question.text} value={answer.value} disabled={disabled} onChange={(value) => set({ value })} /> : null}
      {question.answerType === 'NUMBER' ? <input type="number" aria-label={question.text} value={answer.value} disabled={disabled} onChange={(event) => set({ value: event.target.value })} style={{ maxWidth: 220 }} /> : null}
      {question.answerType === 'DATE' ? <input type="date" aria-label={question.text} value={answer.value} disabled={disabled} onChange={(event) => set({ value: event.target.value })} style={{ maxWidth: 220 }} /> : null}
      {question.answerType === 'TEXT' ? <textarea aria-label={question.text} value={answer.value} disabled={disabled} onChange={(event) => set({ value: event.target.value })} rows={3} /> : null}

      {question.answerType !== 'TEXT' && question.answerType !== 'SIGNATURE' ? (
        <div className="field" style={{ marginTop: '.8rem', marginBottom: 0 }}>
          <label htmlFor={`${name}-comment`} className="small-text">Comment{question.commentRequiredOnFail ? ' (needed if anything is missing)' : ''}</label>
          <textarea id={`${name}-comment`} value={answer.comment} disabled={disabled} onChange={(event) => set({ comment: event.target.value })} rows={2} style={{ minHeight: 64 }} />
        </div>
      ) : null}

      {showFiles ? (
        <div style={{ marginTop: '.7rem' }}>
          <div className="small-text muted">{question.evidenceRequired ? 'Evidence needed' : 'Files'}</div>
          <ul className="timeline">
            {answer.evidenceIds.map((id) => {
              const file = files.get(id);
              return (
                <li key={id} style={{ padding: '.4rem 0' }}>
                  <span className="grow">{file ? `${file.fileName} (${formatFileSize(file.sizeBytes)})` : 'Attached file'}</span>
                  {file ? <button type="button" className="btn small" onClick={() => downloadEvidence(file.id, file.fileName).catch((error) => toast(messageOf(error), 'error'))}>Download</button> : null}
                  {!disabled ? <button type="button" className="btn small" onClick={() => set({ evidenceIds: answer.evidenceIds.filter((entry) => entry !== id) })}>Remove</button> : null}
                </li>
              );
            })}
          </ul>
          {!disabled ? (
            <>
              <input ref={fileInput} type="file" accept={ACCEPTED_FILE_TYPES} hidden onChange={(event) => event.target.files?.[0] && void upload(event.target.files[0])} aria-label={`Add a file for question ${number}`} />
              <button type="button" className="btn small" disabled={uploading} onClick={() => fileInput.current?.click()}>{uploading ? 'Uploading…' : '＋ Add a photo or file'}</button>
            </>
          ) : null}
        </div>
      ) : null}
    </fieldset>
  );
}
