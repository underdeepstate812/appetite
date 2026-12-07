import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { durationLabel, isClock, minutesOf, timeFromMinutes } from "../utils/pickupWindow";

const STEP = 15;
const DAY = 24 * 60;
const TICKS = [0, 6, 12, 18, 24];
const pct = (minutes: number) => `${(Math.min(Math.max(minutes, 0), DAY) / DAY) * 100}%`;

interface TimeRangeFieldProps {
  /** Поля времени получают id `${idPrefix}-start` и `${idPrefix}-end`. */
  idPrefix: string;
  /** «ЧЧ:ММ». «До» не позже «с» — конец на следующие сутки. */
  start: string;
  end: string;
  onChange: (start: string, end: string) => void;
  /** Подпись для скринридеров: «Начало самовывоза», «Конец самовывоза». */
  noun?: string;
  /** Когда заведение работает в этот день (минуты от полуночи) — мятная подсветка на линейке. */
  bands?: Array<[number, number]> | null;
  /** Окно не проходит проверку — полоса на линейке краснеет (ember). */
  invalid?: boolean;
}

/**
 * Время «с — до» одним элементом: два крупных поля времени и под ними линейка суток. На линейке виден весь день: подсвечены часы
 * работы, между двумя ручками лежит окно самовывоза. Ручки можно тянуть, по линейке можно ткнуть — ближайшая ручка прыгнет туда
 * (шаг 15 минут). Точное время вводится в полях: они же доступны с клавиатуры, поэтому сама линейка скрыта от скринридеров.
 */
export function TimeRangeField({ idPrefix, start, end, onChange, noun = "самовывоза", bands, invalid }: TimeRangeFieldProps) {
  // Пока поле набрано не до конца (браузер отдаёт «»), держим черновик у себя, а родителю отдаём только полное время.
  const [draft, setDraft] = useState({ start, end });
  useEffect(() => setDraft({ start, end }), [start, end]);

  const startMin = isClock(start) ? minutesOf(start) : 0;
  const endRaw = isClock(end) ? minutesOf(end) : startMin + 60;
  // «00:00» после начала — это конец суток (24:00), а не «на следующие сутки»
  const endMin = endRaw === 0 && startMin > 0 ? DAY : endRaw <= startMin ? endRaw + DAY : endRaw;
  const overnight = endMin > DAY;
  const duration = endMin - startMin;

  const rail = useRef<HTMLDivElement>(null);
  const drag = useRef<{ which: "start" | "end" | null; x: number } | null>(null);
  const [active, setActive] = useState<"start" | "end" | null>(null);

  const minuteAt = (clientX: number): number => {
    const box = rail.current?.getBoundingClientRect();
    if (!box || box.width === 0) return 0;
    const ratio = Math.min(1, Math.max(0, (clientX - box.left) / box.width));
    return Math.round((ratio * DAY) / STEP) * STEP;
  };
  const moveThumb = (which: "start" | "end", minute: number) => {
    if (which === "start") onChange(timeFromMinutes(Math.min(minute, endMin - STEP)), end);
    else onChange(start, timeFromMinutes(Math.max(minute, startMin + STEP)));
  };

  const handleDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (overnight || (event.pointerType === "mouse" && event.button !== 0)) return;
    const minute = minuteAt(event.clientX);
    const nearStart = Math.abs(minute - startMin);
    const nearEnd = Math.abs(minute - endMin);
    // Ручки лежат вплотную (окно в 15–30 минут) — какую тянуть, решает первое движение: влево — начало, вправо — конец
    const which = Math.abs(nearStart - nearEnd) <= STEP && duration <= STEP * 2 ? null : nearStart < nearEnd ? "start" : "end";
    drag.current = { which, x: event.clientX };
    event.currentTarget.setPointerCapture(event.pointerId);
    if (which) {
      setActive(which);
      moveThumb(which, minute);
    }
  };
  const handleMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state) return;
    if (!state.which) {
      const dx = event.clientX - state.x;
      if (Math.abs(dx) < 3) return;
      state.which = dx < 0 ? "start" : "end";
      setActive(state.which);
    }
    moveThumb(state.which, minuteAt(event.clientX));
  };
  const handleUp = () => {
    drag.current = null;
    setActive(null);
  };

  const changeStart = (value: string) => {
    setDraft((prev) => ({ ...prev, start: value }));
    if (isClock(value)) onChange(value, end);
  };
  const changeEnd = (value: string) => {
    setDraft((prev) => ({ ...prev, end: value }));
    if (isClock(value)) onChange(start, value);
  };

  const spanFrom = Math.min(startMin, DAY);
  const spanTo = Math.min(endMin, DAY);

  return (
    <div className="tr">
      <div className="tr-times">
        <div className="field">
          <label htmlFor={`${idPrefix}-start`}>Начало</label>
          <input id={`${idPrefix}-start`} className="tr-time" type="time" aria-label={`Начало ${noun}`} value={draft.start} onChange={(event) => changeStart(event.target.value)} required />
        </div>
        <span className="tr-dash" aria-hidden="true" />
        <div className="field">
          <label htmlFor={`${idPrefix}-end`}>Конец</label>
          <input id={`${idPrefix}-end`} className="tr-time" type="time" aria-label={`Конец ${noun}`} value={draft.end} onChange={(event) => changeEnd(event.target.value)} required />
        </div>
      </div>

      <div
        className={`tr-ruler${overnight ? " is-locked" : ""}${active ? " is-dragging" : ""}`}
        aria-hidden="true"
        data-testid="time-ruler"
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={handleUp}
      >
        <div className="tr-rail" ref={rail}>
          {(bands ?? []).map(([from, to]) => (
            <i key={`${from}-${to}`} className="tr-band" style={{ left: pct(from), width: `calc(${pct(to)} - ${pct(from)})` }} />
          ))}
          <i className={`tr-span${invalid ? " is-invalid" : ""}`} style={{ left: pct(spanFrom), width: `calc(${pct(spanTo)} - ${pct(spanFrom)})` }} />
          <i className={`tr-thumb${active === "start" ? " is-active" : ""}`} style={{ left: pct(startMin) }} data-thumb="start" />
          <i className={`tr-thumb${active === "end" ? " is-active" : ""}`} style={{ left: pct(Math.min(endMin, DAY)) }} data-thumb="end" />
        </div>
        <div className="tr-ticks">
          {TICKS.map((hour) => (
            <span key={hour} style={{ left: `${(hour / 24) * 100}%` }}>
              {String(hour).padStart(2, "0")}
            </span>
          ))}
        </div>
      </div>

      <p className={`tr-caption${invalid ? " is-invalid" : ""}`} aria-live="polite" data-testid="time-range-caption">
        <strong>{durationLabel(duration)}</strong>
        {overnight ? ` · до ${timeFromMinutes(endMin)} следующего дня` : ""}
      </p>
    </div>
  );
}
