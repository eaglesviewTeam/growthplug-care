'use client';

import { useState } from 'react';
import { SideSlider } from '@growthplug-care/shared-ui';
import type { CareFormAnswers, CareFormDefinition } from '@growthplug-care/shared-types';
import { FormFields } from '../journey/FormFields';

/** Shows the form as a carer will see it, so it can be tried before it is published. Nothing typed here is saved. */
export function FormPreviewPanel({ name, definition, onClose }: { name: string; definition: CareFormDefinition; onClose: () => void }) {
  const [answers, setAnswers] = useState<CareFormAnswers>({});
  return (
    <SideSlider title={`Preview: ${name || 'Form'}`} open onClose={onClose} footer={<button type="button" className="btn" onClick={onClose}>Close preview</button>}>
      <div className="alert b" role="note"><span>This is a preview. Try the questions, including the ones that appear after an answer. Nothing is saved.</span></div>
      {definition.sections.length ? <FormFields definition={definition} answers={answers} onChange={setAnswers} /> : <p className="muted">Add a section and some questions to preview them.</p>}
    </SideSlider>
  );
}
