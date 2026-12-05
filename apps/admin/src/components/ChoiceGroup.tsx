import { useId } from "react";

interface ChoiceOption<T extends string | number> {
  value: T;
  label: string;
}

interface ChoiceGroupProps<T extends string | number> {
  /** id группы: на него ссылаются тесты и aria; у радио внутри — `${id}-${value}` */
  id: string;
  label: string;
  value: T;
  options: ChoiceOption<T>[];
  onChange: (value: T) => void;
}

/**
 * Выбор одного из немногих вариантов — вместо выпадающего списка: все варианты видны сразу, выбор в одно касание.
 * Внутри обычные radio (клавиатура со стрелками и фокус работают сами), поверх них — плитки в стиле кабинета.
 */
export function ChoiceGroup<T extends string | number>({ id, label, value, options, onChange }: ChoiceGroupProps<T>) {
  const labelId = useId();
  return (
    <div className="field">
      <span className="field-label" id={labelId}>
        {label}
      </span>
      <div className="choice-group" role="radiogroup" aria-labelledby={labelId} id={id}>
        {options.map((option) => (
          <label key={option.value} className="choice" htmlFor={`${id}-${option.value}`}>
            <input
              id={`${id}-${option.value}`}
              type="radio"
              name={id}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            <span className="choice-mark" aria-hidden="true" />
            {option.label}
          </label>
        ))}
      </div>
    </div>
  );
}
