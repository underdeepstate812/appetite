import { useId } from "react";

interface ChoiceOption<T extends string | number> {
  value: T;
  label: string;
  /** Вторая строка мелким шрифтом: «5 дек, сб» под «Сегодня». */
  sub?: string;
}

interface ChoiceGroupProps<T extends string | number> {
  /** id группы: на него ссылаются тесты и aria; у радио внутри — `${id}-${value}` */
  id: string;
  label: string;
  value: T;
  options: ChoiceOption<T>[];
  onChange: (value: T) => void;
  className?: string;
}

/**
 * Выбор одного из немногих вариантов — вместо выпадающего списка: все варианты видны сразу, выбор в одно касание.
 * Внутри обычные radio (клавиатура со стрелками и фокус работают сами), поверх них — плитки в стиле кабинета.
 */
export function ChoiceGroup<T extends string | number>({ id, label, value, options, onChange, className }: ChoiceGroupProps<T>) {
  const labelId = useId();
  return (
    <div className="field">
      <span className="field-label" id={labelId}>
        {label}
      </span>
      <div className={`choice-group${className ? ` ${className}` : ""}`} role="radiogroup" aria-labelledby={labelId} id={id}>
        {options.map((option) => (
          <label key={option.value} className={`choice${option.sub ? " has-sub" : ""}`} htmlFor={`${id}-${option.value}`}>
            <input
              id={`${id}-${option.value}`}
              type="radio"
              name={id}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            <span className="choice-mark" aria-hidden="true" />
            {option.sub ? (
              <span className="choice-text">
                {option.label}
                <small>{option.sub}</small>
              </span>
            ) : (
              option.label
            )}
          </label>
        ))}
      </div>
    </div>
  );
}
