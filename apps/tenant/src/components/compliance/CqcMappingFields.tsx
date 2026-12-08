'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import type { AssessmentFrameworkView, KloeView, QualityStatementView, RegulationView } from '@growthplug-care/shared-types';
import { MultiSelectField, RadioGroupField, SelectField } from '@growthplug-care/shared-ui';
import { ASSESSMENT_MODE_OPTIONS, CQC_DOMAIN_LABELS, CQC_DOMAIN_OPTIONS } from '../../constants/cqc';
import type { AssessmentMode, CqcMappingFieldsProps, CqcMappingState } from '../../interfaces/cqc.interface';
import { services } from '../../lib/api';

const STATEMENT_PREFIX = 'statement:';
const KLOE_PREFIX = 'kloe:';

function modeOf(value: CqcMappingState): AssessmentMode {
  if (value.qualityStatementIds.length && value.kloeIds.length) return 'BOTH';
  if (value.qualityStatementIds.length) return 'STATEMENTS';
  if (value.kloeIds.length) return 'KLOES';
  return 'NONE';
}

/**
 * The optional CQC mapping on a requirement. Pick the domains, say whether it maps to quality statements, KLOEs or
 * both, then choose from the configured catalogue. Each list takes several choices, and general requirements leave
 * all of it blank.
 */
export function CqcMappingFields({ value, onChange }: CqcMappingFieldsProps) {
  const [frameworks, setFrameworks] = useState<AssessmentFrameworkView[]>([]);
  const [statements, setStatements] = useState<QualityStatementView[]>([]);
  const [kloes, setKloes] = useState<KloeView[]>([]);
  const [regulations, setRegulations] = useState<RegulationView[]>([]);
  const [mode, setMode] = useState<AssessmentMode>(() => modeOf(value));
  const [frameworkId, setFrameworkId] = useState('');

  useEffect(() => {
    services.cqc.frameworks().then((rows) => setFrameworks(rows.filter((row) => row.isActive))).catch(() => undefined);
    services.cqc.qualityStatements().then((rows) => setStatements(rows.filter((row) => row.isActive || value.qualityStatementIds.includes(row.id)))).catch(() => undefined);
    services.cqc.kloes().then((rows) => setKloes(rows.filter((row) => row.isActive || value.kloeIds.includes(row.id)))).catch(() => undefined);
    services.cqc.regulations().then((rows) => setRegulations(rows.filter((row) => row.isActive || value.regulationIds.includes(row.id)))).catch(() => undefined);
    // Loaded once; the ids kept above are only those already chosen when an existing requirement opens.
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const activeFramework = frameworkId || (frameworks.length === 1 ? frameworks[0].id : '');
  const chosen = useMemo(() => new Set([...value.qualityStatementIds.map((id) => STATEMENT_PREFIX + id), ...value.kloeIds.map((id) => KLOE_PREFIX + id)]), [value.qualityStatementIds, value.kloeIds]);

  // Options follow the framework and domains chosen; anything already chosen stays listed so it can be removed.
  const options = useMemo(() => {
    const fits = (row: { frameworkId: string; domain: QualityStatementView['domain'] }) =>
      (!activeFramework || row.frameworkId === activeFramework) && (!value.cqcDomains.length || value.cqcDomains.includes(row.domain));
    const statementOptions = mode === 'STATEMENTS' || mode === 'BOTH'
      ? statements.filter((row) => fits(row) || chosen.has(STATEMENT_PREFIX + row.id)).map((row) => ({ value: STATEMENT_PREFIX + row.id, label: `${row.reference} · ${row.title}`, hint: `Quality statement, ${CQC_DOMAIN_LABELS[row.domain]}` }))
      : [];
    const kloeOptions = mode === 'KLOES' || mode === 'BOTH'
      ? kloes.filter((row) => fits(row) || chosen.has(KLOE_PREFIX + row.id)).map((row) => ({ value: KLOE_PREFIX + row.id, label: `${row.reference} · ${row.question}`, hint: `KLOE, ${CQC_DOMAIN_LABELS[row.domain]}` }))
      : [];
    return [...statementOptions, ...kloeOptions];
  }, [mode, statements, kloes, activeFramework, value.cqcDomains, chosen]);

  function changeMode(next: string) {
    const nextMode = next as AssessmentMode;
    setMode(nextMode);
    onChange({
      ...value,
      qualityStatementIds: nextMode === 'STATEMENTS' || nextMode === 'BOTH' ? value.qualityStatementIds : [],
      kloeIds: nextMode === 'KLOES' || nextMode === 'BOTH' ? value.kloeIds : [],
    });
  }

  function changeItems(selected: string[]) {
    onChange({
      ...value,
      qualityStatementIds: selected.filter((entry) => entry.startsWith(STATEMENT_PREFIX)).map((entry) => entry.slice(STATEMENT_PREFIX.length)),
      kloeIds: selected.filter((entry) => entry.startsWith(KLOE_PREFIX)).map((entry) => entry.slice(KLOE_PREFIX.length)),
    });
  }

  const noCatalogue = !frameworks.length && !statements.length && !kloes.length;

  return (
    <section className="cqc-mapping" aria-labelledby="cqc-mapping-title">
      <h3 id="cqc-mapping-title">CQC mapping</h3>
      <p className="muted small-text" style={{ marginTop: 0 }}>Optional. Complete when this requirement relates to CQC. You can choose more than one in each list.</p>

      <MultiSelectField label="Applicable CQC domain" options={CQC_DOMAIN_OPTIONS} value={value.cqcDomains} onChange={(cqcDomains) => onChange({ ...value, cqcDomains: cqcDomains as CqcMappingState['cqcDomains'] })} placeholder="Select domain" />

      <RadioGroupField label="Assessment framework" options={ASSESSMENT_MODE_OPTIONS} value={mode} onChange={changeMode} />

      {mode !== 'NONE' ? (
        noCatalogue ? (
          <p className="muted small-text">No framework has been set up yet. An administrator adds one under <Link href="/compliance/cqc/framework/">Compliance › CQC › Quality Statements &amp; KLOEs</Link>.</p>
        ) : (
          <>
            {frameworks.length > 1 ? <SelectField label="Framework" value={activeFramework} onChange={setFrameworkId} placeholder="All frameworks" options={frameworks.map((item) => ({ value: item.id, label: item.name }))} /> : null}
            <MultiSelectField label="Quality Statement / KLOE" options={options} value={[...chosen]} onChange={changeItems} placeholder="Select applicable assessment requirement" hint="Options are populated from the selected framework and domain." />
          </>
        )
      ) : null}

      <MultiSelectField
        label="Applicable regulation"
        options={regulations.map((row) => ({ value: row.id, label: `${row.reference} · ${row.title}` }))}
        value={value.regulationIds}
        onChange={(regulationIds) => onChange({ ...value, regulationIds })}
        placeholder="Select regulation"
        hint={regulations.length ? undefined : 'No regulations have been set up yet. An administrator adds them under Compliance › CQC › Regulatory Requirements.'}
      />
    </section>
  );
}
