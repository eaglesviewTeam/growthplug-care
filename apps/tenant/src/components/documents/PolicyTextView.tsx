'use client';

import { useMemo } from 'react';
import { formatPolicyText } from '@growthplug-care/shared-types';

/** A policy's words laid out as headings, paragraphs and lists, instead of one line per printed line. */
export function PolicyTextView({ text }: { text: string }) {
  const blocks = useMemo(() => formatPolicyText(text), [text]);
  return (
    <div style={{ lineHeight: 1.65 }}>
      {blocks.map((block, index) => {
        if (block.kind === 'heading') return <h3 key={index} style={{ margin: '1.2rem 0 .4rem' }}>{block.text}</h3>;
        if (block.kind === 'list') return <ul key={index} style={{ margin: '.4rem 0 .8rem', paddingLeft: '1.3rem' }}>{block.items.map((item, itemIndex) => <li key={itemIndex}>{item}</li>)}</ul>;
        return <p key={index} style={{ margin: '0 0 .8rem' }}>{block.text}</p>;
      })}
    </div>
  );
}
