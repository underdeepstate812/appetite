import { DAY_SHORT } from "../utils/schedule";

const PRESETS: { label: string; days: number[] }[] = [
  { label: "Каждый день", days: [1, 2, 3, 4, 5, 6, 7] },
  { label: "Будни", days: [1, 2, 3, 4, 5] },
  { label: "Выходные", days: [6, 7] },
];

const sameDays = (a: number[], b: number[]) => a.length === b.length && a.every((day, index) => day === b[index]);

/**
 * Дни недели одной полосой: семь кнопок Пн…Вс в ряд (на телефоне тоже в один ряд, высота 44px) и быстрые наборы
 * «Каждый день», «Будни», «Выходные». Набор, совпадающий с выбранными днями, подсвечен. Выходные дни подписаны цветом ember,
 * как на графике продаж.
 */
export function DayChips({ idPrefix, value, onChange }: { idPrefix: string; value: number[]; onChange: (days: number[]) => void }) {
  const toggle = (day: number) => onChange(value.includes(day) ? value.filter((d) => d !== day) : [...value, day].sort((a, b) => a - b));
  const sorted = [...value].sort((a, b) => a - b);
  return (
    <div className="days">
      <div className="days-head">
        <span id={`${idPrefix}-days-label`} className="field-label">
          Дни недели
        </span>
        <div className="days-presets">
          {PRESETS.map((preset) => (
            <button key={preset.label} type="button" className="btn btn-secondary btn-sm" aria-pressed={sameDays(sorted, preset.days)} onClick={() => onChange(preset.days)}>
              {preset.label}
            </button>
          ))}
        </div>
      </div>
      <div role="group" aria-labelledby={`${idPrefix}-days-label`} className="days-strip">
        {DAY_SHORT.map((label, index) => {
          const day = index + 1;
          return (
            <button key={label} type="button" className={`day${day >= 6 ? " is-weekend" : ""}`} aria-pressed={value.includes(day)} onClick={() => toggle(day)}>
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
