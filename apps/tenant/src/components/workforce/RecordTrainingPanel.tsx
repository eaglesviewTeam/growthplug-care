'use client';

import { useRef, useState } from 'react';
import type { TrainingCourseView } from '@growthplug-care/shared-types';
import { SideSlider, TextField, toast } from '@growthplug-care/shared-ui';
import { ACCEPTED_FILE_TYPES } from '../../constants/compliance';
import { services } from '../../lib/api';
import { messageOf, rules, validateFields, type FieldErrors } from '../../lib/validation';
import { CourseSelect } from './CourseSelect';

const today = () => new Date().toISOString().slice(0, 10);

interface RecordTrainingPanelProps {
  userId: string;
  onClose: () => void;
  onRecorded: () => void;
}

/** Records a completed course for one person, with the certificate if there is one. The expiry is worked out from the course unless it is changed. */
export function RecordTrainingPanel({ userId, onClose, onRecorded }: RecordTrainingPanelProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState({ courseId: '', completedAt: today(), expiresAt: '', score: '' });
  const [course, setCourse] = useState<TrainingCourseView | undefined>();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  async function save() {
    const found = validateFields(form, { courseId: [rules.required('The course')], completedAt: [rules.required('The completion date')] });
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const record = await services.workforce.recordTraining({ userId, courseId: form.courseId, completedAt: form.completedAt, expiresAt: form.expiresAt || undefined, score: form.score ? Number(form.score) : undefined });
      const file = fileInput.current?.files?.[0];
      if (file) {
        const upload = new FormData();
        upload.append('title', `${record.courseName} certificate`);
        upload.append('linkedEntityType', 'TrainingRecord');
        upload.append('linkedEntityId', record.id);
        upload.append('file', file);
        try {
          const evidence = await services.evidence.upload(upload);
          await services.workforce.attachCertificate(record.id, evidence.id);
        } catch (error) {
          toast(`Training saved, but the certificate was not added: ${messageOf(error)}`, 'error');
        }
      }
      toast('Training recorded.');
      onRecorded();
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider
      title="Record training"
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></>}
    >
      <CourseSelect value={form.courseId} onChange={(id, chosen) => { set('courseId')(id); setCourse(chosen); }} error={errors['courseId']} />
      <div className="form-grid">
        <TextField label="Date completed" type="date" value={form.completedAt} onChange={set('completedAt')} error={errors['completedAt']} required />
        <TextField label="Expires" type="date" value={form.expiresAt} onChange={set('expiresAt')} hint={course?.validityMonths ? `Left blank, it is worked out as ${course.validityMonths} months from completion.` : 'Left blank, it never expires.'} />
      </div>
      <TextField label="Score (optional)" type="number" value={form.score} onChange={set('score')} />
      <div className="field">
        <label htmlFor="training-certificate">Certificate (optional)</label>
        <input id="training-certificate" ref={fileInput} type="file" accept={ACCEPTED_FILE_TYPES} />
        <span className="hint">PDF, Word or a photo. Up to 15 MB.</span>
      </div>
    </SideSlider>
  );
}
