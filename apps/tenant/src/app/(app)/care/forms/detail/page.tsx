'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import type { CareFormCategoryView, CareFormDetail } from '@growthplug-care/shared-types';
import { PageHeader, SelectField, StatusFrom, TextField, toast } from '@growthplug-care/shared-ui';
import { SectionEditor } from '../../../../../components/care/forms/SectionEditor';
import { FORM_APPLICABILITY_OPTIONS, FORM_STAGE_OPTIONS, FORM_STATUS_TONES } from '../../../../../constants/care-forms';
import { services } from '../../../../../lib/api';
import { moved, newId } from '../../../../../lib/reorder';
import { messageOf } from '../../../../../lib/validation';
import { useCareHomeStore } from '../../../../../store/care-home.store';

function BuilderView() {
  const router = useRouter();
  const id = useSearchParams().get('id') ?? '';
  const homes = useCareHomeStore((state) => state.homes);
  const [form, setForm] = useState<CareFormDetail | null>(null);
  const [categories, setCategories] = useState<CareFormCategoryView[]>([]);
  const [copyFor, setCopyFor] = useState('');
  const [error, setError] = useState('');
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);

  const show = useCallback((next: CareFormDetail) => {
    setForm(next);
    setDirty(false);
    services.careForms.categories(next.careHomeId ?? undefined).then(setCategories).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (id) services.careForms.get(id).then(show).catch((failure) => setError(messageOf(failure)));
  }, [id, show]);

  if (!form) return error ? <div className="alert r" role="alert">{error}</div> : <div className="card empty">Loading…</div>;
  const locked = !form.permissions.canEdit;
  const change = (next: Partial<CareFormDetail>) => { setForm({ ...form, ...next }); setDirty(true); };
  const sections = form.draft.sections;
  const setSections = (next: typeof sections) => change({ draft: { sections: next } });
  const payload = () => ({ name: form.name, categoryId: form.categoryId, stage: form.stage, applicability: form.applicability, definition: form.draft });

  async function run(action: () => Promise<CareFormDetail>, message: string) {
    setBusy(true);
    setError('');
    try {
      show(await action());
      toast(message);
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setBusy(false);
    }
  }

  async function publish() {
    if (dirty) await services.careForms.update(form!.id, payload());
    return services.careForms.publish(form!.id);
  }

  return (
    <>
      <PageHeader title={form.name || 'Form'} subtitle={`${form.careHomeName ?? 'Organisation form'} · ${form.version ? `version ${form.version}` : 'not yet published'}`} actions={<><StatusFrom map={FORM_STATUS_TONES} value={form.status} /><Link className="btn" href="/care/forms/">All forms</Link></>} />
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      {dirty ? <div className="alert b" role="status">You have unsaved changes.</div> : form.hasUnpublishedChanges ? <div className="alert b" role="status">Saved changes are not published. Carers still see version {form.version}.</div> : null}

      {form.permissions.canCustomise ? (
        <div className="card stack">
          <SelectField label="Give a care home its own copy to change" value={copyFor} onChange={setCopyFor} options={homes.map((home) => ({ value: home.id, label: home.name }))} placeholder="Choose a care home" />
          <div className="row"><button type="button" className="btn" disabled={!copyFor || busy} onClick={async () => { try { const copy = await services.careForms.customise(form.id, copyFor); router.push(`/care/forms/detail/?id=${copy.id}`); } catch (failure) { setError(messageOf(failure)); } }}>Create the home copy</button></div>
        </div>
      ) : null}

      <div className="card stack" style={{ marginTop: '1rem' }}>
        <TextField label="Name" value={form.name} onChange={(name) => change({ name })} disabled={locked} required />
        <SelectField label="Category" value={form.categoryId} onChange={(categoryId) => change({ categoryId })} options={categories.map((category) => ({ value: category.id, label: category.name }))} disabled={locked} />
        <SelectField label="Part of the care journey" value={form.stage} onChange={(stage) => change({ stage: stage as CareFormDetail['stage'] })} options={FORM_STAGE_OPTIONS} disabled={locked} />
        <SelectField label="Who is it for?" value={form.applicability} onChange={(applicability) => change({ applicability: applicability as CareFormDetail['applicability'] })} options={FORM_APPLICABILITY_OPTIONS} disabled={locked} />
      </div>

      <div className="stack" style={{ marginTop: '1rem' }}>
        {sections.map((section, index) => (
          <SectionEditor
            key={section.id}
            section={section}
            earlier={sections.slice(0, index).flatMap((item) => item.questions)}
            index={index}
            count={sections.length}
            disabled={locked}
            onChange={(next) => setSections(sections.map((item, at) => (at === index ? next : item)))}
            onMove={(step) => setSections(moved(sections, index, step))}
            onRemove={() => setSections(sections.filter((_, at) => at !== index))}
          />
        ))}
      </div>

      {!locked ? (
        <div className="row" style={{ marginTop: '1rem' }}>
          <button type="button" className="btn" onClick={() => setSections([...sections, { id: newId(), title: '', questions: [] }])}>Add a section</button>
          <button type="button" className="btn" disabled={busy || !dirty} onClick={() => run(() => services.careForms.update(form.id, payload()), 'Draft saved.')}>Save draft</button>
          <button type="button" className="btn primary" disabled={busy || (!dirty && !form.hasUnpublishedChanges && form.version > 0)} onClick={() => run(publish, 'Published.')}>Publish</button>
          {form.status === 'HIDDEN' ? <button type="button" className="btn" disabled={busy} onClick={() => run(() => services.careForms.show(form.id), 'Form switched on.')}>Switch on</button> : <button type="button" className="btn" disabled={busy} onClick={() => run(() => services.careForms.hide(form.id), 'Form switched off.')}>Switch off</button>}
          {form.permissions.canRemove ? <button type="button" className="btn danger" disabled={busy} onClick={async () => { try { await services.careForms.remove(form.id); toast('Removed.'); router.push('/care/forms/'); } catch (failure) { setError(messageOf(failure)); } }}>{form.careHomeId ? 'Remove home copy' : 'Delete'}</button> : null}
        </div>
      ) : null}
    </>
  );
}

export default function CareFormDetailPage() {
  return (
    <Suspense fallback={null}>
      <BuilderView />
    </Suspense>
  );
}
