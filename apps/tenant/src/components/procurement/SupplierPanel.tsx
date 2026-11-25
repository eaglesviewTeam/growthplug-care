'use client';

import { useState } from 'react';
import type { SupplierView } from '@growthplug-care/shared-types';
import { SelectField, SideSlider, StatusFrom, TextAreaField, TextField, formatDate, toast } from '@growthplug-care/shared-ui';
import { EMPTY_SUPPLIER_FORM, RATING_OPTIONS, SUPPLIER_CATEGORY_OPTIONS, SUPPLIER_STATUS_TONES } from '../../constants/procurement';
import type { SupplierForm } from '../../interfaces/procurement.interface';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { messageOf, rules, validateFields, type FieldErrors } from '../../lib/validation';

interface SupplierPanelProps {
  /** A supplier to view or change; leave out to add one. */
  supplier?: SupplierView;
  onClose: () => void;
  onSaved: () => void;
}

const formFrom = (supplier?: SupplierView): SupplierForm =>
  supplier
    ? { name: supplier.name, category: supplier.category ?? '', contactName: supplier.contactName ?? '', email: supplier.email ?? '', phone: supplier.phone ?? '', address: supplier.address ?? '', paymentTerms: supplier.paymentTerms ?? '', rating: supplier.rating ? String(supplier.rating) : '', notes: supplier.notes ?? '' }
    : EMPTY_SUPPLIER_FORM;

/** Adding or changing a supplier, and approving or suspending it. A supplier cannot be ordered from until it is approved. */
export function SupplierPanel({ supplier, onClose, onSaved }: SupplierPanelProps) {
  const canEdit = usePermission('procurement:edit');
  const canCreate = usePermission('procurement:create');
  const canApprove = usePermission('procurement:approve');
  const [form, setForm] = useState<SupplierForm>(formFrom(supplier));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [suspendReason, setSuspendReason] = useState('');
  const [suspending, setSuspending] = useState(false);
  const [busy, setBusy] = useState(false);
  const readOnly = supplier ? !canEdit : !canCreate;
  const set = (key: keyof SupplierForm) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    try {
      await action();
      toast(done);
      onSaved();
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  function save() {
    const found = validateFields(form, { name: [rules.minLength(2, 'The supplier name')] });
    if (form.email && rules.email(form.email)) found['email'] = 'Enter a valid email address.';
    setErrors(found);
    if (Object.keys(found).length) return;
    const payload = { name: form.name.trim(), category: form.category || undefined, contactName: form.contactName.trim() || undefined, email: form.email.trim() || undefined, phone: form.phone.trim() || undefined, address: form.address.trim() || undefined, paymentTerms: form.paymentTerms.trim() || undefined, rating: form.rating ? Number(form.rating) : undefined, notes: form.notes.trim() || undefined };
    return run(() => (supplier ? services.procurement.updateSupplier(supplier.id, payload) : services.procurement.createSupplier(payload)), supplier ? 'Supplier saved.' : 'Supplier added. It needs approving before it can be ordered from.');
  }

  const footer = (
    <>
      <button type="button" className="btn" onClick={onClose} disabled={busy}>Close</button>
      {supplier && canApprove && supplier.status === 'APPROVED' ? <button type="button" className="btn danger" onClick={() => setSuspending(true)} disabled={busy}>Suspend</button> : null}
      {supplier?.canApprove ? <button type="button" className="btn" onClick={() => run(() => services.procurement.approveSupplier(supplier.id), supplier.status === 'SUSPENDED' ? 'Supplier reinstated.' : 'Supplier approved.')} disabled={busy}>{supplier.status === 'SUSPENDED' ? 'Reinstate' : 'Approve supplier'}</button> : null}
      {!readOnly ? <button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button> : null}
    </>
  );

  return (
    <SideSlider title={supplier ? supplier.name : 'Add a supplier'} open onClose={onClose} footer={footer}>
      {supplier ? (
        <div className="row" style={{ marginBottom: '1rem', gap: '.6rem', flexWrap: 'wrap' }}>
          <StatusFrom map={SUPPLIER_STATUS_TONES} value={supplier.status} />
          {supplier.approvedByName ? <span className="muted small-text">Approved by {supplier.approvedByName}{supplier.approvedAt ? ` on ${formatDate(supplier.approvedAt)}` : ''}</span> : null}
          {supplier.status === 'PENDING' && !supplier.canApprove ? <span className="muted small-text">A different person from whoever added it must approve it.</span> : null}
        </div>
      ) : null}
      <TextField label="Supplier name" value={form.name} onChange={set('name')} error={errors['name']} required disabled={readOnly} maxLength={160} />
      <div className="form-grid">
        <SelectField label="What they supply" value={form.category} onChange={set('category')} options={SUPPLIER_CATEGORY_OPTIONS} placeholder="Choose one" disabled={readOnly} />
        <TextField label="Payment terms" value={form.paymentTerms} onChange={set('paymentTerms')} placeholder="e.g. 30 days" disabled={readOnly} />
      </div>
      <TextField label="Contact name" value={form.contactName} onChange={set('contactName')} disabled={readOnly} />
      <div className="form-grid">
        <TextField label="Email" type="email" value={form.email} onChange={set('email')} error={errors['email']} disabled={readOnly} autoComplete="off" />
        <TextField label="Phone" value={form.phone} onChange={set('phone')} disabled={readOnly} autoComplete="off" />
      </div>
      <TextAreaField label="Address" value={form.address} onChange={set('address')} rows={2} />
      <SelectField label="How reliable are they?" value={form.rating} onChange={set('rating')} options={RATING_OPTIONS} placeholder="Not rated" disabled={readOnly} />
      <TextAreaField label="Notes" value={form.notes} onChange={set('notes')} rows={3} />
      {suspending ? (
        <div className="overlay center" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setSuspending(false)}>
          <div className="dialog" role="dialog" aria-modal="true" aria-label="Suspend this supplier">
            <h2>Suspend this supplier</h2>
            <TextAreaField label="Why?" value={suspendReason} onChange={setSuspendReason} required rows={3} hint="Orders cannot be placed with a suspended supplier. Orders already placed are not cancelled." />
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="btn" onClick={() => setSuspending(false)}>Back</button>
              <button type="button" className="btn danger" disabled={busy || suspendReason.trim().length < 5} onClick={() => supplier && run(() => services.procurement.suspendSupplier(supplier.id, suspendReason.trim()), 'Supplier suspended.')}>Suspend</button>
            </div>
          </div>
        </div>
      ) : null}
    </SideSlider>
  );
}
