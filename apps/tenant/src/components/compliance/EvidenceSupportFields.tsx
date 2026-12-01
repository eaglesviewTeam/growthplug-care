'use client';

import { useEffect, useState } from 'react';
import type { KloeView, QualityStatementView, RegulationView } from '@growthplug-care/shared-types';
import { MultiSelectField } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';

export interface EvidenceSupport {
  requirementIds: string[];
  statementIds: string[];
  kloeIds: string[];
  regulationIds: string[];
}

export const NO_SUPPORT: EvidenceSupport = { requirementIds: [], statementIds: [], kloeIds: [], regulationIds: [] };

/** Turns the chosen items into the link list the API takes. */
export function supportToLinks(support: EvidenceSupport) {
  return [
    ...support.requirementIds.map((entityId) => ({ entityType: 'ComplianceRequirement', entityId })),
    ...support.statementIds.map((entityId) => ({ entityType: 'QualityStatement', entityId })),
    ...support.kloeIds.map((entityId) => ({ entityType: 'Kloe', entityId })),
    ...support.regulationIds.map((entityId) => ({ entityType: 'Regulation', entityId })),
  ];
}

/** What a piece of evidence supports. One record can support several of each, so every list takes more than one. */
export function EvidenceSupportFields({ value, onChange }: { value: EvidenceSupport; onChange: (next: EvidenceSupport) => void }) {
  const [requirements, setRequirements] = useState<Array<{ id: string; label: string }>>([]);
  const [statements, setStatements] = useState<QualityStatementView[]>([]);
  const [kloes, setKloes] = useState<KloeView[]>([]);
  const [regulations, setRegulations] = useState<RegulationView[]>([]);

  useEffect(() => {
    services.compliance.register({ limit: 100 }).then((result) => {
      const seen = new Map<string, string>();
      for (const row of result.data) seen.set(row.requirementId, `${row.reference} · ${row.title}`);
      setRequirements([...seen.entries()].map(([id, label]) => ({ id, label })));
    }).catch(() => undefined);
    services.cqc.qualityStatements().then((rows) => setStatements(rows.filter((row) => row.isActive))).catch(() => undefined);
    services.cqc.kloes().then((rows) => setKloes(rows.filter((row) => row.isActive))).catch(() => undefined);
    services.cqc.regulations().then((rows) => setRegulations(rows.filter((row) => row.isActive))).catch(() => undefined);
  }, []);

  return (
    <fieldset className="cqc-mapping">
      <legend>What this supports</legend>
      <p className="muted small-text" style={{ marginTop: 0 }}>One piece of evidence can support several things. Choose as many as apply.</p>
      <MultiSelectField label="Compliance requirements" options={requirements.map((entry) => ({ value: entry.id, label: entry.label }))} value={value.requirementIds} onChange={(requirementIds) => onChange({ ...value, requirementIds })} placeholder="Select requirements" />
      <MultiSelectField label="Quality statements" options={statements.map((entry) => ({ value: entry.id, label: `${entry.reference} · ${entry.title}` }))} value={value.statementIds} onChange={(statementIds) => onChange({ ...value, statementIds })} placeholder="Select quality statements" />
      <MultiSelectField label="KLOEs" options={kloes.map((entry) => ({ value: entry.id, label: `${entry.reference} · ${entry.question.slice(0, 80)}` }))} value={value.kloeIds} onChange={(kloeIds) => onChange({ ...value, kloeIds })} placeholder="Select KLOEs" />
      <MultiSelectField label="Regulations" options={regulations.map((entry) => ({ value: entry.id, label: `${entry.reference} · ${entry.title}` }))} value={value.regulationIds} onChange={(regulationIds) => onChange({ ...value, regulationIds })} placeholder="Select regulations" />
    </fieldset>
  );
}
