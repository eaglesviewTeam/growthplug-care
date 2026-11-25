'use client';

import type { CleaningCheckResultItem } from '@growthplug-care/shared-types';
import { RESULT_BUTTONS } from '../../constants/housekeeping';
import type { CheckAnswerForm } from '../../interfaces/housekeeping.interface';

interface CheckCompletionListProps {
  items: CleaningCheckResultItem[];
  answers: CheckAnswerForm[];
  onChange: (answers: CheckAnswerForm[]) => void;
  disabled?: boolean;
}

/** The tick-list. Each line has three big buttons and, when it fails, a box for what was wrong. */
export function CheckCompletionList({ items, answers, onChange, disabled }: CheckCompletionListProps) {
  const answerFor = (id: string) => answers.find((answer) => answer.itemId === id);
  const update = (id: string, patch: Partial<CheckAnswerForm>) => onChange(answers.map((answer) => (answer.itemId === id ? { ...answer, ...patch } : answer)));
  const answered = answers.filter((answer) => answer.result).length;
  return (
    <div className="stack" style={{ gap: '.8rem' }}>
      <p className="muted small-text" role="status" style={{ margin: 0 }}>{answered} of {items.length} lines answered</p>
      {items.map((item, index) => {
        const answer = answerFor(item.id);
        return (
          <div key={item.id} className="card" style={{ padding: '.9rem' }}>
            <div style={{ fontWeight: 600, marginBottom: '.6rem' }}>
              {index + 1}. {item.label}
              {item.critical ? <span className="badge r" style={{ marginLeft: '.5rem' }}>Critical</span> : null}
            </div>
            <div className="row" role="group" aria-label={`Answer for ${item.label}`} style={{ gap: '.5rem', flexWrap: 'wrap' }}>
              {RESULT_BUTTONS.map((button) => {
                const chosen = answer?.result === button.value;
                return (
                  <button
                    key={button.value}
                    type="button"
                    className={`btn${chosen ? (button.tone === 'r' ? ' danger' : ' primary') : ''}`}
                    style={{ flex: '1 1 6rem', minHeight: 52, fontSize: '1.05rem' }}
                    aria-pressed={chosen}
                    disabled={disabled}
                    onClick={() => update(item.id, { result: button.value })}
                  >
                    {button.label}
                  </button>
                );
              })}
            </div>
            {answer?.result === 'FAIL' ? (
              <div className="field" style={{ marginTop: '.6rem' }}>
                <label htmlFor={`note-${item.id}`}>What was wrong? *</label>
                <textarea id={`note-${item.id}`} rows={2} value={answer.note} onChange={(event) => update(item.id, { note: event.target.value })} disabled={disabled} maxLength={500} />
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
