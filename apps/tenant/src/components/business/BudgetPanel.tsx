'use client';

import { useState } from 'react';
import { formatPounds, type BudgetLineView } from '@growthplug-care/shared-types';
import { ConfirmDialog, SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { BUDGET_CATEGORY_OPTIONS, EMPTY_BUDGET_FORM, MONTH_OPTIONS } from '../../constants/business';
import type { BudgetForm } from '../../interfaces/business.interface';
import { services } from '../../lib/api';
import { messageOf, validateFields, type FieldErrors } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';

interface BudgetPanelProps {
  /** A line to change; leave out to add one. */
  line?: BudgetLineView;
  /** Year suggested for a new line. */
  financialYear: number;
  onClose: () => void;
  onSaved: () => void;
}

const amountProblem = (value: string, label: string, required: boolean) => {
  if (value.trim() === '') return required ? `${label} is required.` : '';
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? '' : `${label} must be a number, 0 or more.`;
};

/** Setting a budget for a heading, for the whole year or one month, and recording what has been spent. */
export function BudgetPanel({ line, financialYear, onClose, onSaved }: BudgetPanelProps) {
  const homes = useCareHomeStore((state) => state.homes);
  const [form, setForm] = useState<BudgetForm>(
    line
      ? { careHomeId: line.careHomeId ?? '', financialYear: String(line.financialYear), month: line.month ? String(line.month) : '', category: line.category, budgetAmount: String(line.budgetAmount), actualAmount: String(line.actualAmount), notes: line.notes ?? '' }
      : { ...EMPTY_BUDGET_FORM, financialYear: String(financialYear) },
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState(false);
  const set = (key: keyof BudgetForm) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  async function save() {
    const found = validateFields(form, { category: [(value: string) => (value ? '' : 'Choose the budget heading.')] });
    const budgetProblem = amountProblem(form.budgetAmount, 'The budget', true);
    const actualProblem = amountProblem(form.actualAmount, 'The amount spent', false);
    if (budgetProblem) found['budgetAmount'] = budgetProblem;
    if (actualProblem) found['actualAmount'] = actualProblem;
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const amounts = { budgetAmount: Number(form.budgetAmount), actualAmount: form.actualAmount.trim() === '' ? undefined : Number(form.actualAmount), notes: form.notes.trim() || undefined };
      if (line) await services.business.updateBudget(line.id, amounts);
      else await services.business.createBudget({ ...amounts, careHomeId: form.careHomeId || undefined, financialYear: Number(form.financialYear), month: form.month ? Number(form.month) : undefined, category: form.category });
      toast('Budget saved.');
      onSaved();
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!line) return;
    setBusy(true);
    try {
      await services.business.deleteBudget(line.id);
      toast('Budget line removed.');
      onSaved();
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
      setRemoving(false);
    }
  }

  const years = [financialYear - 1, financialYear, financialYear + 1];
  return (
    <SideSlider
      title={line ? 'Change this budget' : 'Add a budget'}
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose} disabled={busy}>Cancel</button>{line ? <button type="button" className="btn danger" onClick={() => setRemoving(true)} disabled={busy}>Remove</button> : null}<button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></>}
    >
      {line ? <p className="muted" style={{ marginTop: 0 }}>{line.category} · {line.careHomeName ?? 'Whole organisation'} · {line.month ? MONTH_OPTIONS[line.month - 1].label : 'Whole year'} {line.financialYear}/{String(line.financialYear + 1).slice(2)}</p> : (
        <>
          <SelectField label="Care home" value={form.careHomeId} onChange={set('careHomeId')} options={homes.map((home) => ({ value: home.id, label: home.name }))} placeholder="Whole organisation" hint="Leave as whole organisation for a budget that covers every home." />
          <SelectField label="Financial year" value={form.financialYear} onChange={set('financialYear')} options={years.map((year) => ({ value: String(year), label: `April ${year} to March ${year + 1}` }))} required />
          <SelectField label="Budget heading" value={form.category} onChange={set('category')} options={BUDGET_CATEGORY_OPTIONS} placeholder="Choose one" error={errors['category']} required />
          <SelectField label="Which month?" value={form.month} onChange={set('month')} options={MONTH_OPTIONS} placeholder="The whole year" hint="Set a heading for the whole year or month by month, not both." />
        </>
      )}
      <TextField label="Budget (£)" type="number" value={form.budgetAmount} onChange={set('budgetAmount')} error={errors['budgetAmount']} required />
      <TextField label="Spent so far (£)" type="number" value={form.actualAmount} onChange={set('actualAmount')} error={errors['actualAmount']} hint="Type what has been spent, or use “Update from deliveries” on the overview." />
      {line ? <p className="muted small-text">Currently {formatPounds(line.actualAmount)} spent of {formatPounds(line.budgetAmount)}.</p> : null}
      <TextAreaField label="Notes (optional)" value={form.notes} onChange={set('notes')} rows={2} />
      <ConfirmDialog open={removing} title="Remove this budget line?" message="The line and its figures are removed. This is recorded in the audit log." confirmLabel="Remove" danger busy={busy} onConfirm={remove} onCancel={() => setRemoving(false)} />
    </SideSlider>
  );
}
