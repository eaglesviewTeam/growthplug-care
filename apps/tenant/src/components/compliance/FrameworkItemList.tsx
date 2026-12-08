'use client';

import { StatusBadge, StatusFrom } from '@growthplug-care/shared-ui';
import { ITEM_STATUS_TONES } from '../../constants/cqc-ui';
import type { FrameworkItem, FrameworkItemListProps } from '../../interfaces/framework.interface';
import { splitLines } from '../../lib/framework-lines';
import { useDragReorder } from '../../lib/useDragReorder';
import { CqcDomainBadges } from './CqcDomainBadges';

const wordingOf = (item: FrameworkItem) => ('title' in item ? item.title : item.question);

/** A framework's items in the order inspections show them, with drag and arrow buttons to change it. */
export function FrameworkItemList({ items, itemLabel, canConfigure, canReorder, onReorder, onEdit, onStatus }: FrameworkItemListProps) {
  const reorderable = canConfigure && canReorder;
  const { rowProps, handleProps, step } = useDragReorder(items, onReorder, reorderable);
  if (!items.length) return <div className="empty" style={{ padding: '1.2rem' }}><strong>No {itemLabel.toLowerCase()} items here</strong>{canConfigure ? <p>Add one, or use Bulk upload.</p> : null}</div>;
  return (
    <ol className="line-list" style={{ padding: '0 1rem 1rem' }}>
      {items.map((item, index) => {
        const drag = rowProps(index);
        return (
          <li key={item.id} {...drag} className={`line-item ${drag.className}`}>
            {reorderable ? <span className="drag-handle" aria-hidden="true" title="Drag to reorder" {...handleProps(index)}>⠿</span> : null}
            <div className="grow">
              <div className="row between" style={{ flexWrap: 'wrap', gap: '.4rem' }}>
                <strong>{item.reference}</strong>
                <span className="row" style={{ gap: '.3rem', flexWrap: 'wrap' }}><StatusFrom map={ITEM_STATUS_TONES} value={item.status} /><StatusBadge tone="n">v{item.version}</StatusBadge></span>
              </div>
              <div>{wordingOf(item)}</div>
              <CqcDomainBadges domains={item.domains.length ? item.domains : [item.domain]} />
              <div className="cell-sub">
                {item.assessmentQuestions.length} {item.assessmentQuestions.length === 1 ? 'question' : 'questions'} · {splitLines(item.evidenceRequirements).length} evidence · {item.requirementCount} linked requirements
                {item.regulations.length ? ` · ${item.regulations.map((regulation) => regulation.reference).join(', ')}` : ''}
              </div>
              {item.breachIndicators.length ? <div className="tag-list">{item.breachIndicators.map((tag) => <span key={tag} className="tag-chip">{tag}</span>)}</div> : null}
              {canConfigure ? (
                <div className="row" style={{ gap: '.4rem', flexWrap: 'wrap' }}>
                  <button type="button" className="btn small" onClick={() => onEdit(item)}>Edit</button>
                  {item.status === 'DRAFT' ? <button type="button" className="btn small primary" onClick={() => onStatus(item, 'PUBLISHED')}>Publish</button> : null}
                  {item.status === 'ARCHIVED'
                    ? <button type="button" className="btn small" onClick={() => onStatus(item, 'PUBLISHED')}>Restore</button>
                    : <button type="button" className="btn small" onClick={() => onStatus(item, 'ARCHIVED')}>Archive</button>}
                </div>
              ) : null}
            </div>
            {reorderable ? (
              <div className="line-tools">
                <button type="button" aria-label={`Move ${item.reference} up`} disabled={index === 0} onClick={() => step(index, -1)}>↑</button>
                <button type="button" aria-label={`Move ${item.reference} down`} disabled={index === items.length - 1} onClick={() => step(index, 1)}>↓</button>
              </div>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
