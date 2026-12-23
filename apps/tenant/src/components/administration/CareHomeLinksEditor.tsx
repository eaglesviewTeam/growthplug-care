'use client';

import { CARE_HOME_LINK_LABEL_SUGGESTIONS, CARE_HOME_LINK_LIMIT } from '@growthplug-care/shared-types';
import { TextField } from '@growthplug-care/shared-ui';
import type { CareHomeLinkInput } from '../../interfaces/care-home.interface';

interface CareHomeLinksEditorProps {
  links: CareHomeLinkInput[];
  onChange: (links: CareHomeLinkInput[]) => void;
  errors: Record<number, string>;
}

/** The home's web pages: a label and an address for each, such as "CQC page" or "Facebook". */
export function CareHomeLinksEditor({ links, onChange, errors }: CareHomeLinksEditorProps) {
  const change = (index: number, key: keyof CareHomeLinkInput) => (value: string) => onChange(links.map((link, position) => (position === index ? { ...link, [key]: value } : link)));
  return (
    <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
      <legend><strong>Home links</strong></legend>
      <p className="muted small-text" style={{ marginTop: 0 }}>Add the pages that belong to this home: its CQC page, carehomes.co.uk page, website, Google page and social media. All optional.</p>
      <ul className="plain-list stack">
        {links.map((link, index) => (
          <li key={index} className="card" style={{ padding: '.7rem' }}>
            <div className="form-grid">
              <TextField label="What is it?" value={link.label} onChange={change(index, 'label')} suggestions={[...CARE_HOME_LINK_LABEL_SUGGESTIONS]} placeholder="e.g. CQC page" maxLength={80} />
              <TextField label="Web address" value={link.url} onChange={change(index, 'url')} placeholder="https://" error={errors[index]} maxLength={500} />
            </div>
            <button type="button" className="btn small danger" onClick={() => onChange(links.filter((_, position) => position !== index))}>Remove this link</button>
          </li>
        ))}
      </ul>
      {links.length < CARE_HOME_LINK_LIMIT ? <button type="button" className="btn" style={{ minHeight: 44 }} onClick={() => onChange([...links, { label: '', url: '' }])}>＋ Add a link</button> : null}
    </fieldset>
  );
}
