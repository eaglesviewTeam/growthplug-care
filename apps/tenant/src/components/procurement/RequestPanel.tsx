'use client';

import { useState } from 'react';
import { APPROVER_TIER_LABELS, fromPence, formatPounds, requiredApproverTier, type PurchaseRequestDetail } from '@growthplug-care/shared-types';
import { SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { BUDGET_CATEGORY_OPTIONS, EMPTY_LINE } from '../../constants/procurement';
import type { LineForm, RequestForm } from '../../interfaces/procurement.interface';
import { services } from '../../lib/api';
import { messageOf, rules, validateFields, type FieldErrors } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';
import { LineEditor, lineProblem, linesToPayload, linesTotalPence } from './LineEditor';

interface RequestPanelProps {
  /** A draft being changed; leave out to raise a new request. */
  existing?: PurchaseRequestDetail;
  onClose: () => void;
  onSaved: (request: PurchaseRequestDetail) => void;
}

const STEPS = ['What and where', 'The items', 'Check and send'];

/** Raising a request in three short steps: what and where, the items, then a check before it goes for approval. */
export function RequestPanel({ existing, onClose, onSaved }: RequestPanelProps) {
  const homes = useCareHomeStore((state) => state.homes);
  const contextHomeId = useCareHomeStore((state) => state.careHomeId);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<RequestForm>({
    careHomeId: existing?.careHomeId ?? (contextHomeId || (homes.length === 1 ? homes[0].id : '')),
    title: existing?.title ?? '',
    justification: existing?.justification ?? '',
    budgetCategory: existing?.budgetCategory ?? '',
    neededBy: existing?.neededBy?.slice(0, 10) ?? '',
  });
  const [lines, setLines] = useState<LineForm[]>(existing?.lines.length ? existing.lines.map((line) => ({ description: line.description, quantity: String(line.quantity), unit: line.unit ?? '', unitPrice: String(line.unitPrice) })) : [{ ...EMPTY_LINE }]);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [lineError, setLineError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key: keyof RequestForm) => (value: string) => setForm((current) => ({ ...current, [key]: value }));
  const totalPence = linesTotalPence(lines);

  function next() {
    if (step === 0) {
      const found = validateFields(form, { careHomeId: [rules.required('The care home')], title: [rules.minLength(3, 'What you need')] });
      setErrors(found);
      if (Object.keys(found).length) return;
    }
    if (step === 1) {
      const problem = lineProblem(lines);
      setLineError(problem);
      if (problem) return;
    }
    setStep(step + 1);
  }

  async function save(submit: boolean) {
    setBusy(true);
    try {
      const payload = {
        title: form.title.trim(),
        justification: form.justification.trim() || undefined,
        budgetCategory: form.budgetCategory || undefined,
        neededBy: form.neededBy ? new Date(`${form.neededBy}T12:00:00Z`).toISOString() : undefined,
        lines: linesToPayload(lines),
      };
      let saved = existing ? await services.procurement.updateRequest(existing.id, payload) : await services.procurement.createRequest({ ...payload, careHomeId: form.careHomeId, submit: false });
      if (submit) saved = await services.procurement.submitRequest(saved.id);
      toast(submit ? `Request ${saved.reference} sent for approval.` : `Request ${saved.reference} saved as a draft.`);
      onSaved(saved);
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  const footer = (
    <>
      <button type="button" className="btn" onClick={step === 0 ? onClose : () => setStep(step - 1)} disabled={busy}>{step === 0 ? 'Cancel' : 'Back'}</button>
      {step < 2 ? <button type="button" className="btn primary" onClick={next}>Next</button> : (
        <>
          <button type="button" className="btn" onClick={() => save(false)} disabled={busy}>Save as draft</button>
          <button type="button" className="btn primary" onClick={() => save(true)} disabled={busy}>{busy ? 'Saving…' : 'Send for approval'}</button>
        </>
      )}
    </>
  );

  return (
    <SideSlider title={existing ? `Change ${existing.reference}` : 'New purchase request'} open onClose={onClose} footer={footer}>
      <ol className="row" style={{ listStyle: 'none', padding: 0, margin: '0 0 1rem', gap: '.4rem', flexWrap: 'wrap' }} aria-label="Steps">
        {STEPS.map((label, index) => (
          <li key={label} aria-current={index === step ? 'step' : undefined} className={`badge ${index < step ? 'g' : index === step ? 'b' : 'n'}`} style={{ minHeight: 32 }}>
            {index < step ? '✓ ' : `${index + 1}. `}{label}
          </li>
        ))}
      </ol>
      {step === 0 ? (
        <>
          <SelectField label="Which care home is it for?" value={form.careHomeId} onChange={set('careHomeId')} options={homes.map((home) => ({ value: home.id, label: home.name }))} placeholder="Choose a home" error={errors['careHomeId']} required disabled={!!existing} />
          <TextField label="What do you need?" value={form.title} onChange={set('title')} error={errors['title']} required placeholder="e.g. Incontinence products for the month" maxLength={160} />
          <div className="form-grid">
            <SelectField label="What is it for?" value={form.budgetCategory} onChange={set('budgetCategory')} options={BUDGET_CATEGORY_OPTIONS} placeholder="Choose a budget heading" hint="This is how the spend is reported." />
            <TextField label="Needed by" type="date" value={form.neededBy} onChange={set('neededBy')} />
          </div>
          <TextAreaField label="Why is it needed?" value={form.justification} onChange={set('justification')} rows={3} hint="Helps the person approving it." />
        </>
      ) : null}
      {step === 1 ? <LineEditor lines={lines} onChange={(value) => { setLines(value); setLineError(''); }} errors={lineError} /> : null}
      {step === 2 ? (
        <div className="stack">
          <div className="card">
            <strong>{form.title}</strong>
            <div className="cell-sub">{homes.find((home) => home.id === form.careHomeId)?.name ?? ''}{form.budgetCategory ? ` · ${form.budgetCategory}` : ''}{form.neededBy ? ` · needed by ${form.neededBy}` : ''}</div>
            <ul style={{ paddingLeft: '1.1rem' }}>
              {lines.map((line, index) => <li key={index}>{line.quantity} {line.unit} {line.description} at £{Number(line.unitPrice || 0).toFixed(2)} each</li>)}
            </ul>
            <div className="row between"><span>Total</span><strong style={{ fontSize: '1.3rem' }}>{formatPounds(fromPence(totalPence))}</strong></div>
          </div>
          <div className="alert b" role="note"><span>{APPROVER_TIER_LABELS[requiredApproverTier(totalPence)]} can approve a request this size. You will be told when it is decided.</span></div>
        </div>
      ) : null}
    </SideSlider>
  );
}
