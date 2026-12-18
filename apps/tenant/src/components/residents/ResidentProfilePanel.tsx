'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useState } from 'react';
import type { EvidenceView, ResidentCreated, ResidentDetail, UserView } from '@growthplug-care/shared-types';
import { CheckboxField, SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { EMPTY_PROFILE_FORM, FUNDING_OPTIONS, GENDER_OPTIONS, RESUSCITATION_OPTIONS } from '../../constants/residents';
import { RESIDENT_PHOTO_CATEGORY } from '../../constants/evidence-capture';
import type { StagedEvidence } from '../../interfaces/evidence-capture.interface';
import type { ResidentProfileForm } from '../../interfaces/resident.interface';
import { uploadStagedEvidence } from '../../lib/evidence-capture';
import { EvidenceCapture } from '../evidence/EvidenceCapture';
import { ResidentAvatar } from './ResidentAvatar';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { messageOf, rules, validateFields, type FieldErrors } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';

interface ResidentProfilePanelProps {
  /** Present when editing; absent when recording a new enquiry. */
  resident?: ResidentDetail;
  onClose: () => void;
  onCreated?: (created: ResidentCreated, canOpen: boolean) => void;
  onSaved?: (resident: ResidentDetail) => void;
}

const dateOnly = (value: string | null) => (value ? value.slice(0, 10) : '');

function formFrom(resident: ResidentDetail): ResidentProfileForm {
  return {
    ...EMPTY_PROFILE_FORM,
    careHomeId: resident.careHomeId,
    firstName: resident.firstName,
    lastName: resident.lastName,
    preferredName: resident.preferredName ?? '',
    dateOfBirth: dateOnly(resident.dateOfBirth),
    gender: resident.gender ?? '',
    nhsNumber: resident.nhsNumber ?? '',
    fundingType: resident.fundingType ?? '',
    previousAddress: resident.previousAddress ?? '',
    gpName: resident.gpName ?? '',
    gpPractice: resident.gpPractice ?? '',
    gpPhone: resident.gpPhone ?? '',
    allergies: resident.allergies.join(', '),
    medicalConditions: resident.medicalConditions ?? '',
    mobility: resident.mobility ?? '',
    communicationNeeds: resident.communicationNeeds ?? '',
    religion: resident.religion ?? '',
    culturalNeeds: resident.culturalNeeds ?? '',
    lackOfCapacity: resident.lackOfCapacity,
    dolsInPlace: resident.dolsInPlace,
    dolsExpiry: dateOnly(resident.dolsExpiry),
    resuscitationStatus: resident.resuscitationStatus,
    keyWorkerId: resident.keyWorkerId ?? '',
    notes: resident.notes ?? '',
  };
}

/** Records an enquiry or edits a profile. Plain language throughout; only a few things are required. */
export function ResidentProfilePanel({ resident, onClose, onCreated, onSaved }: ResidentProfilePanelProps) {
  const editing = !!resident;
  const homes = useCareHomeStore((state) => state.homes);
  const contextHomeId = useCareHomeStore((state) => state.careHomeId);
  const [form, setForm] = useState<ResidentProfileForm>(() => (resident ? formFrom(resident) : { ...EMPTY_PROFILE_FORM, careHomeId: contextHomeId || (homes.length === 1 ? homes[0].id : '') }));
  const [people, setPeople] = useState<UserView[]>([]);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [photo, setPhoto] = useState<StagedEvidence[]>([]);
  const [proof, setProof] = useState<StagedEvidence[]>([]);
  const [documents, setDocuments] = useState<EvidenceView[]>([]);
  const [existingProofId, setExistingProofId] = useState('');
  const canViewUsers = usePermission('user:view');
  const canOpen = usePermission('resident:view', form.careHomeId || undefined);
  const set = (key: keyof ResidentProfileForm) => (value: string) => setForm((current) => ({ ...current, [key]: value }));
  const setFlag = (key: 'lackOfCapacity' | 'dolsInPlace') => (value: boolean) => setForm((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    if (canViewUsers) services.users.list(OPTIONS_QUERY).then((result) => setPeople(result.data.filter((person) => person.accountStatus !== 'DEACTIVATED'))).catch(() => undefined);
  }, [canViewUsers]);

  useEffect(() => {
    if (resident) services.evidence.list({ linkedEntityType: 'Resident', linkedEntityId: resident.id, limit: 50 }).then((result) => setDocuments(result.data.filter((item) => item.category !== RESIDENT_PHOTO_CATEGORY))).catch(() => undefined);
  }, [resident]);

  const needsProof = form.resuscitationStatus === 'DNACPR_IN_PLACE' || form.dolsInPlace;

  function payload(): Record<string, unknown> {
    const text = (value: string) => value.trim();
    const body: Record<string, unknown> = {
      firstName: text(form.firstName),
      lastName: text(form.lastName),
      preferredName: text(form.preferredName),
      gender: form.gender,
      nhsNumber: text(form.nhsNumber),
      fundingType: form.fundingType,
      previousAddress: text(form.previousAddress),
      gpName: text(form.gpName),
      gpPractice: text(form.gpPractice),
      gpPhone: text(form.gpPhone),
      allergies: form.allergies.split(',').map((item) => item.trim()).filter(Boolean),
      medicalConditions: text(form.medicalConditions),
      mobility: text(form.mobility),
      communicationNeeds: text(form.communicationNeeds),
      religion: text(form.religion),
      culturalNeeds: text(form.culturalNeeds),
      lackOfCapacity: form.lackOfCapacity,
      dolsInPlace: form.dolsInPlace,
      resuscitationStatus: form.resuscitationStatus,
      notes: text(form.notes),
    };
    if (form.dateOfBirth) body['dateOfBirth'] = new Date(`${form.dateOfBirth}T00:00:00Z`).toISOString();
    if (form.dolsInPlace && form.dolsExpiry) body['dolsExpiry'] = new Date(`${form.dolsExpiry}T00:00:00Z`).toISOString();
    if (form.keyWorkerId) body['keyWorkerId'] = form.keyWorkerId;
    return body;
  }

  async function sendEvidence(residentId: string, careHomeId: string): Promise<number> {
    const base = { linkedEntityType: 'Resident', linkedEntityId: residentId, careHomeId };
    const failedPhoto = await uploadStagedEvidence(photo, { ...base, category: RESIDENT_PHOTO_CATEGORY, title: 'Photo' });
    const failedProof = await uploadStagedEvidence(proof, { ...base, category: form.dolsInPlace ? 'DoLS authorisation' : 'DNACPR', title: form.dolsInPlace ? 'DoLS authorisation' : 'DNACPR' });
    return failedPhoto + failedProof;
  }

  async function save() {
    const found = validateFields({ careHomeId: form.careHomeId, firstName: form.firstName, lastName: form.lastName }, {
      careHomeId: editing ? [] : [rules.required('The care home')],
      firstName: [rules.required('First name')],
      lastName: [rules.required('Last name')],
    });
    if (form.nhsNumber.trim() && !/^\d{10}$/.test(form.nhsNumber.replace(/[\s-]/g, ''))) found['nhsNumber'] = 'An NHS number is ten digits. You can type spaces or dashes between them.';
    if (form.dolsInPlace && !form.dolsExpiry) found['dolsExpiry'] = 'Enter the date the authorisation ends.';
    if (needsProof && !proof.length && !existingProofId) found['proof'] = 'Add the DNACPR or authorisation document: upload a new one or choose one already on file.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      if (resident) {
        const saved = await services.residents.update(resident.id, payload());
        const failed = await sendEvidence(resident.id, resident.careHomeId);
        toast(failed ? `Profile saved, but ${failed} file${failed === 1 ? '' : 's'} could not be added.` : 'Profile saved.');
        onSaved?.(saved);
      } else {
        const created = await services.residents.create({ ...payload(), careHomeId: form.careHomeId });
        const failed = await sendEvidence(created.id, form.careHomeId);
        toast(failed ? `Enquiry ${created.reference} recorded, but ${failed} file${failed === 1 ? '' : 's'} could not be added.` : `Enquiry ${created.reference} recorded.`);
        onCreated?.(created, canOpen);
      }
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider
      title={editing ? 'Edit profile' : 'Record an enquiry'}
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : editing ? 'Save profile' : 'Record the enquiry'}</button></>}
    >
      <p className="muted small-text" style={{ marginTop: 0 }}>This is personal and health information. Only add what the home needs, and only people with access can read it.</p>
      {!editing ? <SelectField label="Care home" value={form.careHomeId} onChange={set('careHomeId')} options={homes.map((home) => ({ value: home.id, label: home.name }))} placeholder="Choose a home" error={errors['careHomeId']} required /> : null}
      <div className="row" style={{ gap: '1rem', alignItems: 'center', marginBottom: '.75rem' }}>
        {resident ? <ResidentAvatar name={resident.displayName} photoEvidenceId={resident.photoEvidenceId} /> : null}
        <EvidenceCapture label="Passport-style photo" items={photo} onChange={setPhoto} photoOnly single />
      </div>
      <div className="form-grid">
        <TextField label="First name" value={form.firstName} onChange={set('firstName')} error={errors['firstName']} required autoComplete="off" />
        <TextField label="Last name" value={form.lastName} onChange={set('lastName')} error={errors['lastName']} required autoComplete="off" />
      </div>
      <div className="form-grid">
        <TextField label="Likes to be called" value={form.preferredName} onChange={set('preferredName')} autoComplete="off" />
        <TextField label="Date of birth" type="date" value={form.dateOfBirth} onChange={set('dateOfBirth')} />
      </div>
      <div className="form-grid">
        <SelectField label="Gender" value={form.gender} onChange={set('gender')} options={GENDER_OPTIONS} placeholder="Not recorded" />
        <TextField label="NHS number" value={form.nhsNumber} onChange={set('nhsNumber')} error={errors['nhsNumber']} hint="Ten digits. Stored securely." autoComplete="off" />
      </div>
      <div className="form-grid">
        <SelectField label="How is the place funded?" value={form.fundingType} onChange={set('fundingType')} options={FUNDING_OPTIONS} placeholder="Not recorded" />
        <TextField label="Previous address" value={form.previousAddress} onChange={set('previousAddress')} autoComplete="off" />
      </div>
      <h4>GP</h4>
      <div className="form-grid">
        <TextField label="GP name" value={form.gpName} onChange={set('gpName')} />
        <TextField label="Practice" value={form.gpPractice} onChange={set('gpPractice')} />
      </div>
      <TextField label="GP phone" value={form.gpPhone} onChange={set('gpPhone')} />
      <h4>Health and care needs</h4>
      <TextField label="Allergies" value={form.allergies} onChange={set('allergies')} hint="Separate each with a comma, for example: Penicillin, Latex." />
      <TextAreaField label="Medical conditions" value={form.medicalConditions} onChange={set('medicalConditions')} rows={3} />
      <div className="form-grid">
        <TextAreaField label="Mobility" value={form.mobility} onChange={set('mobility')} rows={2} />
        <TextAreaField label="How they communicate" value={form.communicationNeeds} onChange={set('communicationNeeds')} rows={2} />
      </div>
      <SelectField label="Resuscitation status" value={form.resuscitationStatus} onChange={set('resuscitationStatus')} options={RESUSCITATION_OPTIONS} />
      <div className="form-grid">
        <TextField label="Religion" value={form.religion} onChange={set('religion')} />
        <TextField label="Cultural needs" value={form.culturalNeeds} onChange={set('culturalNeeds')} />
      </div>
      {needsProof ? (
        <div className="card" style={{ background: 'var(--surface)' }}>
          <strong>Evidence is needed for {form.resuscitationStatus === 'DNACPR_IN_PLACE' ? 'the DNACPR' : 'the authorisation'}{form.resuscitationStatus === 'DNACPR_IN_PLACE' && form.dolsInPlace ? ' and the authorisation' : ''}</strong>
          {documents.length ? <SelectField label="Use a document already on file" value={existingProofId} onChange={setExistingProofId} options={documents.map((item) => ({ value: item.id, label: item.title }))} placeholder="None chosen" /> : null}
          <EvidenceCapture label="Or add a new document" items={proof} onChange={setProof} />
          {errors['proof'] ? <div className="field-error" role="alert">{errors['proof']}</div> : null}
        </div>
      ) : null}
      <h4>Capacity and safeguards</h4>
      <CheckboxField label="Lacks capacity to make some decisions" checked={form.lackOfCapacity} onChange={setFlag('lackOfCapacity')} />
      <CheckboxField label="A deprivation of liberty authorisation (DoLS) is in place" checked={form.dolsInPlace} onChange={setFlag('dolsInPlace')} />
      {form.dolsInPlace ? <TextField label="Authorisation ends on" type="date" value={form.dolsExpiry} onChange={set('dolsExpiry')} error={errors['dolsExpiry']} hint="We remind the key worker and manager 30 days before." /> : null}
      {canViewUsers ? (
        <SelectField label="Key worker" value={form.keyWorkerId} onChange={set('keyWorkerId')} options={people.map((person) => ({ value: person.id, label: person.displayName }))} placeholder="Not assigned" />
      ) : null}
      <TextAreaField label="Other notes" value={form.notes} onChange={set('notes')} rows={3} />
    </SideSlider>
  );
}
