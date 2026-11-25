'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useState } from 'react';
import type { ContractView, SupplierView, UserView } from '@growthplug-care/shared-types';
import { CheckboxField, SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { EMPTY_CONTRACT_FORM } from '../../constants/business';
import type { ContractForm } from '../../interfaces/business.interface';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { messageOf, rules, validateFields, type FieldErrors } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';

interface ContractPanelProps {
  /** A contract to change; leave out to add one. */
  contract?: ContractView;
  onClose: () => void;
  onSaved: (contract: ContractView) => void;
}

const day = (value: string | null) => (value ? value.slice(0, 10) : '');

/** Adding or changing a contract. The notice date is worked out from the end of the term and the notice period. */
export function ContractPanel({ contract, onClose, onSaved }: ContractPanelProps) {
  const homes = useCareHomeStore((state) => state.homes);
  const canViewUsers = usePermission('user:view');
  const canViewSuppliers = usePermission('procurement:view');
  const [people, setPeople] = useState<UserView[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierView[]>([]);
  const [form, setForm] = useState<ContractForm>(
    contract
      ? { title: contract.title, careHomeId: contract.careHomeId ?? '', supplierId: contract.supplierId ?? '', counterparty: contract.counterparty ?? '', startDate: day(contract.startDate), endDate: day(contract.endDate), renewalDate: day(contract.renewalDate), value: contract.value === null ? '' : String(contract.value), noticeDays: String(contract.noticeDays), ownerId: contract.ownerId ?? '', notes: contract.notes ?? '' }
      : EMPTY_CONTRACT_FORM,
  );
  const [autoRenews, setAutoRenews] = useState(contract?.autoRenews ?? false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const set = (key: keyof ContractForm) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    if (canViewUsers) services.users.list(OPTIONS_QUERY).then((result) => setPeople(result.data.filter((person) => person.accountStatus !== 'DEACTIVATED'))).catch(() => undefined);
    if (canViewSuppliers) services.procurement.suppliers(OPTIONS_QUERY).then((result) => setSuppliers(result.data)).catch(() => undefined);
  }, [canViewUsers, canViewSuppliers]);

  async function save() {
    const found = validateFields(form, { title: [rules.minLength(3, 'The contract title')], startDate: [rules.required('The start date')] });
    if (form.endDate && form.startDate && form.endDate < form.startDate) found['endDate'] = 'The end date cannot be before the start date.';
    if (form.value.trim() !== '' && !(Number(form.value) >= 0)) found['value'] = 'The value must be a number, 0 or more.';
    const notice = Number(form.noticeDays || 0);
    if (!Number.isInteger(notice) || notice < 0 || notice > 730) found['noticeDays'] = 'Notice must be a whole number of days, up to 730.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const payload = {
        title: form.title.trim(),
        supplierId: form.supplierId || undefined,
        counterparty: form.counterparty.trim() || undefined,
        startDate: new Date(`${form.startDate}T12:00:00Z`).toISOString(),
        endDate: form.endDate ? new Date(`${form.endDate}T12:00:00Z`).toISOString() : undefined,
        renewalDate: form.renewalDate ? new Date(`${form.renewalDate}T12:00:00Z`).toISOString() : undefined,
        value: form.value.trim() === '' ? undefined : Number(form.value),
        noticeDays: notice,
        autoRenews,
        ownerId: form.ownerId || undefined,
        notes: form.notes.trim() || undefined,
      };
      const saved = contract ? await services.business.updateContract(contract.id, payload) : await services.business.createContract({ ...payload, careHomeId: form.careHomeId || undefined });
      toast(contract ? 'Contract saved.' : `Contract ${saved.reference} added.`);
      onSaved(saved);
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider
      title={contract ? `Change ${contract.reference}` : 'Add a contract'}
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose} disabled={busy}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></>}
    >
      <TextField label="What is the contract for?" value={form.title} onChange={set('title')} error={errors['title']} required maxLength={160} />
      {!contract ? <SelectField label="Care home" value={form.careHomeId} onChange={set('careHomeId')} options={homes.map((home) => ({ value: home.id, label: home.name }))} placeholder="Whole organisation" hint="Leave as whole organisation for a contract that covers every home." /> : null}
      <TextField label="Who is it with?" value={form.counterparty} onChange={set('counterparty')} maxLength={160} />
      {suppliers.length ? <SelectField label="Supplier on your list (optional)" value={form.supplierId} onChange={set('supplierId')} options={suppliers.map((supplier) => ({ value: supplier.id, label: supplier.name }))} placeholder="None" /> : null}
      <div className="form-grid">
        <TextField label="Starts" type="date" value={form.startDate} onChange={set('startDate')} error={errors['startDate']} required />
        <TextField label="Ends" type="date" value={form.endDate} onChange={set('endDate')} error={errors['endDate']} hint="Leave empty if it has no end date." />
      </div>
      <CheckboxField label="It renews on its own unless we give notice" checked={autoRenews} onChange={setAutoRenews} />
      <div className="form-grid">
        <TextField label="Next renewal date" type="date" value={form.renewalDate} onChange={set('renewalDate')} hint="For contracts that renew each term." />
        <TextField label="Notice we must give (days)" type="number" value={form.noticeDays} onChange={set('noticeDays')} error={errors['noticeDays']} />
      </div>
      <TextField label="Value (£ a year or in total)" type="number" value={form.value} onChange={set('value')} error={errors['value']} />
      {canViewUsers ? <SelectField label="Who looks after it?" value={form.ownerId} onChange={set('ownerId')} options={people.map((person) => ({ value: person.id, label: person.displayName }))} placeholder="Nobody yet" hint="They are reminded as the notice date gets close." /> : null}
      <TextAreaField label="Notes (optional)" value={form.notes} onChange={set('notes')} rows={3} />
    </SideSlider>
  );
}
