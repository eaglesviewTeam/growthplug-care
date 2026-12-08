'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import type { AuditTemplateView } from '@growthplug-care/shared-types';
import { PageHeader, SelectField, StatusFrom, TEMPLATE_STATUS_TONES, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { QuestionEditor } from '../../../../../components/audits/QuestionEditor';
import { ANSWER_TYPE_LABELS, AUDIT_TEMPLATE_TYPE_OPTIONS } from '../../../../../constants/audits';
import type { TemplateDraft } from '../../../../../interfaces/audit.interface';
import { blankQuestion, blankTemplate, draftProblem, newKey, targetsBefore, toDraft, toPayload } from '../../../../../lib/audit-draft';
import { services } from '../../../../../lib/api';
import { useOrganisationPermission } from '../../../../../lib/usePermission';
import { messageOf } from '../../../../../lib/validation';

function move<T>(items: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (target < 0 || target >= items.length) return items;
  const copy = [...items];
  [copy[index], copy[target]] = [copy[target], copy[index]];
  return copy;
}

function BuilderView() {
  const router = useRouter();
  const id = useSearchParams().get('id');
  const canConfigure = useOrganisationPermission('audit:configure');
  const [template, setTemplate] = useState<AuditTemplateView | null>(null);
  const [draft, setDraft] = useState<TemplateDraft>(blankTemplate);
  const [loading, setLoading] = useState(!!id);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const editable = canConfigure && (!template || template.status === 'DRAFT');

  useEffect(() => {
    if (!id) return;
    services.audits.template(id).then((row) => { setTemplate(row); setDraft(toDraft(row)); }).catch((error) => setProblem(messageOf(error))).finally(() => setLoading(false));
  }, [id]);

  const patchSection = (key: string, changes: Partial<TemplateDraft['sections'][number]>) => setDraft((current) => ({ ...current, sections: current.sections.map((section) => (section.key === key ? { ...section, ...changes } : section)) }));

  async function save(thenPublish = false) {
    const found = draftProblem(draft);
    setProblem(found ?? '');
    if (found) return;
    setBusy(true);
    try {
      let saved = template ? await services.audits.updateTemplate(template.id, toPayload(draft)) : await services.audits.createTemplate(toPayload(draft));
      if (thenPublish) saved = await services.audits.publishTemplate(saved.id);
      toast(thenPublish ? 'Template published. It is ready to schedule.' : 'Draft saved.');
      if (thenPublish) router.push('/audits/templates/');
      else if (!template) router.replace(`/audits/templates/edit/?id=${saved.id}`);
      else { setTemplate(saved); setDraft(toDraft(saved)); }
    } catch (error) {
      setProblem(messageOf(error));
    } finally {
      setBusy(false);
    }
  }

  async function newVersion() {
    if (!template) return;
    try {
      const copy = await services.audits.newTemplateVersion(template.id);
      toast('A new draft version was created.');
      router.push(`/audits/templates/edit/?id=${copy.id}`);
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  if (loading) return <div className="skeleton" style={{ height: 260 }} aria-busy="true" />;
  return (
    <>
      <PageHeader
        title={template ? template.name : 'New audit template'}
        subtitle={template ? `${template.code} · version ${template.version}` : 'Build the checklist once, then schedule it as often as you need.'}
        actions={
          <>
            <Link href="/audits/templates/" className="btn">Back</Link>
            {template ? <StatusFrom map={TEMPLATE_STATUS_TONES} value={template.status} /> : null}
            {template && template.status !== 'DRAFT' && canConfigure ? <button type="button" className="btn primary" onClick={newVersion}>Create a new version</button> : null}
          </>
        }
      />
      {!editable && template && template.status !== 'DRAFT' ? <div className="alert b"><span>This template is in use, so it cannot be changed: past audits must still make sense. Create a new version to improve it.</span></div> : null}
      {problem ? <div className="alert r" role="alert">{problem}</div> : null}
      <fieldset disabled={!editable} style={{ border: 0, padding: 0, margin: 0 }}>
        <div className="card" style={{ marginBottom: '1rem' }}>
          <div className="form-grid">
            <TextField label="Template name" value={draft.name} onChange={(name) => setDraft({ ...draft, name })} required />
            <TextField label="Category" value={draft.category} onChange={(category) => setDraft({ ...draft, category })} placeholder="e.g. Health and safety" />
            <TextField label="Pass mark (%)" type="number" value={String(draft.passMark)} onChange={(value) => setDraft({ ...draft, passMark: Math.max(0, Math.min(100, Number(value) || 0)) })} hint="An audit passes at or above this score, and only if no critical question is failed." />
            <SelectField label="Used for" value={draft.auditType} onChange={(auditType) => setDraft({ ...draft, auditType: auditType as TemplateDraft['auditType'] })} options={AUDIT_TEMPLATE_TYPE_OPTIONS} />
          </div>
          <TextAreaField label="Description" value={draft.description} onChange={(description) => setDraft({ ...draft, description })} rows={2} />
        </div>
        <div className="stack">
          {draft.sections.map((section, sectionIndex) => (
            <div key={section.key} className="card">
              <div className="row between" style={{ marginBottom: '.6rem' }}>
                <div className="grow"><TextField label={`Section ${sectionIndex + 1}`} value={section.title} onChange={(title) => patchSection(section.key, { title })} /></div>
                <div className="row">
                  <button type="button" className="btn small" onClick={() => setDraft({ ...draft, sections: move(draft.sections, sectionIndex, -1) })} aria-label="Move section up">↑</button>
                  <button type="button" className="btn small" onClick={() => setDraft({ ...draft, sections: move(draft.sections, sectionIndex, 1) })} aria-label="Move section down">↓</button>
                  <button type="button" className="btn small danger" disabled={draft.sections.length < 2} onClick={() => setDraft({ ...draft, sections: draft.sections.filter((entry) => entry.key !== section.key) })}>Remove section</button>
                </div>
              </div>
              <div className="stack">
                {section.questions.map((question, index) => (
                  <QuestionEditor
                    key={question.key}
                    question={question}
                    index={index}
                    earlier={targetsBefore(draft, question.key)}
                    onChange={(changed) => patchSection(section.key, { questions: section.questions.map((entry) => (entry.key === question.key ? changed : entry)) })}
                    onRemove={() => patchSection(section.key, { questions: section.questions.filter((entry) => entry.key !== question.key) })}
                    onMove={(direction) => patchSection(section.key, { questions: move(section.questions, index, direction) })}
                  />
                ))}
                <button type="button" className="btn small" style={{ alignSelf: 'flex-start' }} onClick={() => patchSection(section.key, { questions: [...section.questions, blankQuestion()] })}>＋ Add a question</button>
              </div>
            </div>
          ))}
          <button type="button" className="btn" style={{ alignSelf: 'flex-start' }} onClick={() => setDraft({ ...draft, sections: [...draft.sections, { key: newKey(), title: `Section ${draft.sections.length + 1}`, questions: [blankQuestion()] }] })}>＋ Add a section</button>
        </div>
      </fieldset>
      {editable ? (
        <div className="row" style={{ justifyContent: 'flex-end', marginTop: '1.2rem' }}>
          <button type="button" className="btn" onClick={() => save(false)} disabled={busy}>Save draft</button>
          <button type="button" className="btn primary" onClick={() => save(true)} disabled={busy}>{busy ? 'Saving…' : 'Save and publish'}</button>
        </div>
      ) : null}
      <p className="muted small-text" style={{ marginTop: '1rem' }}>Answer types: {Object.values(ANSWER_TYPE_LABELS).join(' · ')}.</p>
    </>
  );
}

export default function TemplateBuilderPage() {
  return (
    <Suspense fallback={null}>
      <BuilderView />
    </Suspense>
  );
}
