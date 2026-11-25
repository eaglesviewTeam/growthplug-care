'use client';

import { useState } from 'react';
import { DAY_LABELS, MEAL_TYPES, MEAL_TYPE_LABELS } from '@growthplug-care/shared-types';
import type { MenuItemForm } from '../../interfaces/catering.interface';
import { AllergenChips } from './AllergenChips';
import { DishPanel } from './DishPanel';

interface MenuGridProps {
  items: MenuItemForm[];
  cycleWeeks: number;
  editable: boolean;
  onChange?: (items: MenuItemForm[]) => void;
}

const blankDish = (weekNumber: number, dayOfWeek: number, mealType: string): MenuItemForm => ({ weekNumber, dayOfWeek, mealType, name: '', description: '', allergens: [], dietaryTags: [] });

/**
 * The weekly menu as a grid of days and meals. Each cell lists its dishes with their allergens in words.
 * On a phone each day becomes its own block, so there is no sideways scrolling.
 */
export function MenuGrid({ items, cycleWeeks, editable, onChange }: MenuGridProps) {
  const [week, setWeek] = useState(1);
  const [editing, setEditing] = useState<{ index: number | null; dish: MenuItemForm } | null>(null);
  const meals = MEAL_TYPES.filter((meal) => meal !== 'SNACK' || items.some((item) => item.mealType === 'SNACK'));
  const inCell = (day: number, meal: string) => items.map((item, index) => ({ item, index })).filter(({ item }) => item.weekNumber === week && item.dayOfWeek === day && item.mealType === meal);

  function saveDish(dish: MenuItemForm) {
    if (!editing || !onChange) return;
    onChange(editing.index === null ? [...items, dish] : items.map((item, index) => (index === editing.index ? dish : item)));
    setEditing(null);
  }

  return (
    <>
      {cycleWeeks > 1 ? (
        <nav className="tabs" aria-label="Week of the menu">
          {Array.from({ length: cycleWeeks }, (_, index) => <button key={index} type="button" className={week === index + 1 ? 'on' : undefined} aria-current={week === index + 1 ? 'true' : undefined} onClick={() => setWeek(index + 1)}>Week {index + 1}</button>)}
        </nav>
      ) : null}
      <div className="stack" style={{ gap: '.8rem' }}>
        {DAY_LABELS.map((dayLabel, dayIndex) => {
          const day = dayIndex + 1;
          return (
            <section key={dayLabel} className="card" style={{ padding: '.9rem' }} aria-label={dayLabel}>
              <h3 style={{ margin: '0 0 .6rem' }}>{dayLabel}</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(13rem, 1fr))', gap: '.8rem' }}>
                {meals.map((meal) => (
                  <div key={meal}>
                    <div className="muted small-text" style={{ fontWeight: 600, marginBottom: '.3rem' }}>{MEAL_TYPE_LABELS[meal]}</div>
                    <div className="stack" style={{ gap: '.4rem' }}>
                      {inCell(day, meal).map(({ item, index }) => (
                        <button key={index} type="button" className="btn" disabled={!editable} onClick={() => setEditing({ index, dish: item })} style={{ display: 'block', textAlign: 'left', height: 'auto', padding: '.5rem .7rem', width: '100%' }}>
                          <div style={{ fontWeight: 600 }}>{item.name}</div>
                          {item.allergens.length ? <div style={{ marginTop: '.25rem' }}><AllergenChips allergens={item.allergens} /></div> : null}
                        </button>
                      ))}
                      {inCell(day, meal).length === 0 && !editable ? <span className="muted small-text">Nothing planned</span> : null}
                      {editable ? <button type="button" className="btn small" onClick={() => setEditing({ index: null, dish: blankDish(week, day, meal) })}>＋ Add a dish</button> : null}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
      {editing ? (
        <DishPanel
          dish={editing.dish}
          cycleWeeks={cycleWeeks}
          isNew={editing.index === null}
          onClose={() => setEditing(null)}
          onSave={saveDish}
          onRemove={editing.index === null || !onChange ? undefined : () => { onChange(items.filter((_, index) => index !== editing.index)); setEditing(null); }}
        />
      ) : null}
    </>
  );
}
