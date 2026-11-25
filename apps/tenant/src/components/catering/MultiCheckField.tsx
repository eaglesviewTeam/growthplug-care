'use client';

interface MultiCheckFieldProps {
  label: string;
  options: Array<{ value: string; label: string }>;
  selected: string[];
  onChange: (selected: string[]) => void;
  columns?: number;
}

/** A group of tick boxes, for picking several allergens or dish tags at once. */
export function MultiCheckField({ label, options, selected, onChange, columns = 2 }: MultiCheckFieldProps) {
  const toggle = (value: string) => onChange(selected.includes(value) ? selected.filter((entry) => entry !== value) : [...selected, value]);
  return (
    <fieldset style={{ border: 0, padding: 0, margin: '0 0 1rem' }}>
      <legend style={{ fontWeight: 600, marginBottom: '.4rem' }}>{label}</legend>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${columns > 1 ? '13rem' : '100%'}, 1fr))`, gap: '.25rem .75rem' }}>
        {options.map((option) => (
          <label key={option.value} className="check" style={{ minHeight: 44 }}>
            <input type="checkbox" checked={selected.includes(option.value)} onChange={() => toggle(option.value)} />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
