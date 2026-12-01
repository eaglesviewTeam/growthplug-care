'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import type { AssessmentFrameworkView, CqcAssessmentSummary, UserView } from '@growthplug-care/shared-types';
import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { DataTable, ListToolbar, ModalDialog, MultiSelectField, PageHeader, Paginator, SelectField, StatusFrom, TextField, formatDate, toast, usePaginatedList } from '@growthplug-care/shared-ui';
import { RatingBadge } from '../../../../../components/compliance/CqcPerformanceCard';
import { CQC_DOMAIN_OPTIONS } from '../../../../../constants/cqc';
import { ASSESSMENT_STATUS_TONES, ASSESSMENT_TYPE_OPTIONS, FRAMEWORK_KIND_LABELS, FRAMEWORK_KIND_OPTIONS } from '../../../../../constants/cqc-ui';
import { services } from '../../../../../lib/api';
import { usePermission } from '../../../../../lib/usePermission';
import { messageOf, rules, validateFields, type FieldErrors } from '../../../../../lib/validation';
import { useAuthStore } from '../../../../../store/auth.store';
import { useCareHomeStore } from '../../../../../store/care-home.store';

const STATUS_OPTIONS = Object.entries(ASSESSMENT_STATUS_TONES).map(([value, entry]) => ({ value, label: entry.label }));

function AssessmentsList() {
  const router = useRouter();
  const startRequested = useSearchParams().get('start') === '1';
  const canStart = usePermission('compliance:create');
  const canListUsers = usePermission('user:view');
  const me = useAuthStore((state) => state.profile);
  const homes = useCareHomeStore((state) => state.homes);
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', assessmentStatus: '' });
  const list = usePaginatedList<CqcAssessmentSummary>((query) => services.cqc.assessments(query), { ...filters, careHomeId: careHomeContext });
  const [frameworks, setFrameworks] = useState<AssessmentFrameworkView[]>([]);
  const [people, setPeople] = useState<UserView[]>([]);
  const blank = { name: '', careHomeId: '', frameworkId: '', frameworkKind: 'QUALITY_STATEMENTS', domains: [] as string[], periodStart: '', periodEnd: '', leadId: '', type: 'PERIODIC' };
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(blank);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    services.cqc.frameworks().then((rows) => setFrameworks(rows.filter((row) => row.isActive))).catch(() => undefined);
    if (canListUsers) services.users.list(OPTIONS_QUERY).then((result) => setPeople(result.data.filter((person) => person.accountStatus !== 'DEACTIVATED'))).catch(() => undefined);
  }, [canListUsers]);
  useEffect(() => { if (startRequested && canStart) openForm(); }, [startRequested, canStart]); // eslint-disable-line react-hooks/exhaustive-deps

  function openForm() {
    setErrors({});
    setForm({ ...blank, careHomeId: careHomeContext || (homes.length === 1 ? homes[0].id : ''), frameworkId: frameworks[0]?.id ?? '', leadId: me?.id ?? '' });
    setOpen(true);
  }

  async function start() {
    const found = validateFields({ name: form.name, careHomeId: form.careHomeId, frameworkId: form.frameworkId, periodStart: form.periodStart, periodEnd: form.periodEnd, leadId: form.leadId }, { name: [rules.required('A name'), rules.minLength(3, 'The name')], careHomeId: [rules.required('A care home')], frameworkId: [rules.required('A framework')], periodStart: [rules.required('A start date')], periodEnd: [rules.required('An end date')], leadId: [rules.required('An assessment lead')] });
    if (form.periodStart && form.periodEnd && form.periodEnd < form.periodStart) found['periodEnd'] = 'The end date is before the start.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const created = await services.cqc.startAssessment({ ...form, domains: form.domains.length ? form.domains : undefined });
      setOpen(false);
      router.push(`/compliance/cqc/assessments/detail/?id=${created.id}`);
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  const leadOptions = people.length ? people.map((person) => ({ value: person.id, label: person.displayName })) : me ? [{ value: me.id, label: me.displayName }] : [];
  return (
    <>
      <PageHeader title="Assessments" subtitle="Self-assessments of each home against the CQC framework. Once approved, an assessment gives the home its rating." actions={canStart ? <button type="button" className="btn primary" onClick={openForm}>＋ Start assessment</button> : null} />
      <div className="card flush">
        <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search assessments…" filters={[{ key: 'assessmentStatus', label: 'statuses', options: STATUS_OPTIONS }]} />
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          onRowClick={(row) => router.push(`/compliance/cqc/assessments/detail/?id=${row.id}`)}
          emptyTitle="No assessments yet"
          emptyHint={canStart ? 'Use “Start assessment” to begin the first one.' : undefined}
          columns={[
            { key: 'name', header: 'Assessment', render: (row) => <><div className="cell-title">{row.name}</div><div className="cell-sub">{row.reference} · {ASSESSMENT_TYPE_OPTIONS.find((option) => option.value === row.type)?.label}</div></> },
            { key: 'home', header: 'Home', render: (row) => row.careHomeName },
            { key: 'framework', header: 'Framework', render: (row) => FRAMEWORK_KIND_LABELS[row.frameworkKind] },
            { key: 'progress', header: 'Answered', render: (row) => `${row.itemsAnswered} of ${row.itemsTotal}` },
            { key: 'status', header: 'Status', render: (row) => <StatusFrom map={ASSESSMENT_STATUS_TONES} value={row.status} /> },
            { key: 'rating', header: 'Rating', render: (row) => (row.status === 'APPROVED' ? <RatingBadge rating={row.rating} /> : <span className="muted">Not rated</span>) },
            { key: 'period', header: 'Period', render: (row) => `${formatDate(row.periodStart)} – ${formatDate(row.periodEnd)}` },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>

      <ModalDialog open={open} title="Start an assessment" onClose={() => !busy && setOpen(false)} footer={<><button type="button" className="btn" onClick={() => setOpen(false)} disabled={busy}>Cancel</button><button type="button" className="btn primary" onClick={start} disabled={busy}>{busy ? 'Starting…' : 'Start assessment'}</button></>}>
        <TextField label="Assessment name" value={form.name} onChange={(value) => setForm({ ...form, name: value })} error={errors['name']} placeholder="e.g. Annual CQC Assessment" required />
        <SelectField label="Care home" value={form.careHomeId} onChange={(value) => setForm({ ...form, careHomeId: value })} error={errors['careHomeId']} placeholder="Choose…" options={homes.map((home) => ({ value: home.id, label: home.name }))} required />
        <div className="form-grid">
          <SelectField label="Framework" value={form.frameworkId} onChange={(value) => setForm({ ...form, frameworkId: value })} error={errors['frameworkId']} placeholder="Choose…" options={frameworks.map((entry) => ({ value: entry.id, label: entry.name }))} required />
          <SelectField label="Assess against" value={form.frameworkKind} onChange={(value) => setForm({ ...form, frameworkKind: value })} options={FRAMEWORK_KIND_OPTIONS} hint="The published version is copied in when you start." />
        </div>
        <MultiSelectField label="Domains" options={CQC_DOMAIN_OPTIONS} value={form.domains} onChange={(domains) => setForm({ ...form, domains })} placeholder="All five domains" hint="Leave empty to assess all five." />
        <div className="form-grid">
          <TextField label="Period starts" type="date" value={form.periodStart} onChange={(value) => setForm({ ...form, periodStart: value })} error={errors['periodStart']} required />
          <TextField label="Period ends" type="date" value={form.periodEnd} onChange={(value) => setForm({ ...form, periodEnd: value })} error={errors['periodEnd']} required />
          <SelectField label="Assessment lead" value={form.leadId} onChange={(value) => setForm({ ...form, leadId: value })} error={errors['leadId']} options={leadOptions} required />
          <SelectField label="Assessment type" value={form.type} onChange={(value) => setForm({ ...form, type: value })} options={ASSESSMENT_TYPE_OPTIONS} />
        </div>
      </ModalDialog>
    </>
  );
}

export default function AssessmentsPage() {
  return <Suspense fallback={null}><AssessmentsList /></Suspense>;
}
