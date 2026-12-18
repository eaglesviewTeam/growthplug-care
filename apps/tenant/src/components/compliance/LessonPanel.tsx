'use client';

import { useState } from 'react';
import type { LessonLearnedView, LessonShareScope } from '@growthplug-care/shared-types';
import { SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { LESSON_SCOPE_OPTIONS, LESSON_SOURCE_OPTIONS } from '../../constants/lessons';
import { AiDraftButton } from '../actions/AiDraftButton';
import { services } from '../../lib/api';
import { FIX_FIELDS_MESSAGE, useFieldErrors } from '../../lib/useFieldErrors';
import { messageOf } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';

interface LessonPanelProps {
  /** Writing a lesson from an action takes the home and source from it. */
  action?: { id: string; title: string; reference: string };
  lesson?: LessonLearnedView;
  onClose: () => void;
  onSaved: (lesson: LessonLearnedView) => void;
}

/** Writes or edits a lesson learned: what happened, what was learned and what will change. */
export function LessonPanel({ action, lesson, onClose, onSaved }: LessonPanelProps) {
  const homes = useCareHomeStore((state) => state.homes);
  const contextHome = useCareHomeStore((state) => state.careHomeId);
  const [form, setForm] = useState({
    title: lesson?.title ?? (action ? `Lesson from ${action.reference}` : ''),
    whatHappened: lesson?.whatHappened ?? '',
    whatWeLearned: lesson?.whatWeLearned ?? '',
    whatWeWillChange: lesson?.whatWeWillChange ?? '',
    careHomeId: lesson?.careHomeId ?? contextHome ?? '',
    sourceGroup: lesson?.sourceGroup ?? 'OTHER',
    shareScope: (lesson?.shareScope ?? 'HOME') as LessonShareScope,
  });
  const [error, setError] = useState('');
  const fieldErrors = useFieldErrors();
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => { fieldErrors.clear(key); setForm((current) => ({ ...current, [key]: value })); };
  const fromAction = !!(action ?? lesson?.correctiveActionId);

  async function save() {
    const valid = fieldErrors.check({
      title: form.title.trim().length < 3 && 'Give the lesson a title.',
      whatHappened: form.whatHappened.trim().length < 3 && 'Say what happened.',
      whatWeLearned: form.whatWeLearned.trim().length < 3 && 'Say what was learned.',
    });
    if (!valid) return setError(FIX_FIELDS_MESSAGE);
    setError('');
    setBusy(true);
    try {
      const base = { title: form.title, whatHappened: form.whatHappened, whatWeLearned: form.whatWeLearned, whatWeWillChange: form.whatWeWillChange, shareScope: form.shareScope };
      const saved = lesson
        ? await services.lessons.update(lesson.id, { ...base, ...(fromAction ? {} : { sourceGroup: form.sourceGroup }) })
        : await services.lessons.create({ ...base, ...(action ? { correctiveActionId: action.id } : { sourceGroup: form.sourceGroup, ...(form.careHomeId ? { careHomeId: form.careHomeId } : {}) }) });
      toast(lesson ? 'Lesson updated.' : 'Lesson saved as a draft. Share it when it is ready.');
      onSaved(saved);
      onClose();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider title={lesson ? 'Edit lesson learned' : 'Add a lesson learned'} open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></>}>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      {action ? <p className="muted small-text">From action {action.reference}: {action.title}</p> : null}
      <TextField label="Title" value={form.title} onChange={set('title')} error={fieldErrors.errors['title']} required />
      <TextAreaField label="What happened?" value={form.whatHappened} onChange={set('whatHappened')} rows={3} error={fieldErrors.errors['whatHappened']} required />
      <AiDraftButton purpose="LESSON_WHAT_HAPPENED" title={form.title} existing={[form.whatHappened, form.whatWeLearned].filter(Boolean).join('\n\n')} onDraft={set('whatHappened')} />
      <TextAreaField label="What did we learn?" value={form.whatWeLearned} onChange={set('whatWeLearned')} rows={3} error={fieldErrors.errors['whatWeLearned']} required />
      <AiDraftButton purpose="LESSON_WHAT_WE_LEARNED" title={form.title} existing={[form.whatHappened, form.whatWeLearned].filter(Boolean).join('\n\n')} onDraft={set('whatWeLearned')} />
      <TextAreaField label="What will we change?" value={form.whatWeWillChange} onChange={set('whatWeWillChange')} rows={3} />
      <AiDraftButton purpose="LESSON_WHAT_WE_WILL_CHANGE" title={form.title} existing={[form.whatHappened, form.whatWeLearned].filter(Boolean).join('\n\n')} onDraft={set('whatWeWillChange')} />
      <div className="form-grid">
        {fromAction ? null : <SelectField label="Where did it come from?" value={form.sourceGroup} onChange={set('sourceGroup')} options={LESSON_SOURCE_OPTIONS} />}
        {fromAction || lesson ? null : <SelectField label="Care home" value={form.careHomeId} onChange={set('careHomeId')} placeholder="Every home" options={homes.map((home) => ({ value: home.id, label: home.name }))} />}
        {form.careHomeId || fromAction ? <SelectField label="Who should see it once shared?" value={form.shareScope} onChange={set('shareScope')} options={LESSON_SCOPE_OPTIONS} /> : null}
      </div>
    </SideSlider>
  );
}
