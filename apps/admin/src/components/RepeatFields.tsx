import { useMemo } from "react";
import { SCHEDULE_RULES, scheduleHoursProblem, upcomingOccurrences, validateScheduleTiming, type Business } from "@apetite/shared";
import { DayChips } from "./DayChips";
import { LEAD_OPTIONS, browserTimeZone, dateOf, describeDays, formatClock, formatOccurrenceDate, timeOf } from "../utils/schedule";
import { ChoiceGroup } from "./ChoiceGroup";
import { FieldAlert } from "./FieldAlert";

export interface RepeatState {
  enabled: boolean;
  daysOfWeek: number[];
  publishLeadMinutes: number;
  /** «ГГГГ-ММ-ДД» или пусто — без даты окончания. */
  endsOn: string;
}

export const DEFAULT_REPEAT: RepeatState = { enabled: false, daysOfWeek: [1, 2, 3, 4, 5], publishLeadMinutes: 180, endsOn: "" };

interface RepeatFieldsProps {
  idPrefix: string;
  value: RepeatState;
  onChange: (next: RepeatState) => void;
  /**
   * Начало и конец самовывоза из полей формы выше (значения datetime-local). Время суток берём отсюда, поэтому второй раз его не
   * вводят; дата начала — это первая (ручная) выкладка, её в предпросмотре «следующих» не повторяем.
   */
  pickupStart: string;
  pickupEnd: string;
  /** Для проверки по часам работы заведения. */
  business?: Pick<Business, "workingHours" | "timezone">;
}

/** Ошибка в настройках повторения (для формы) или null. Те же проверки, что на сервере. */
export function repeatError(value: RepeatState, pickupStart: string, pickupEnd: string, business?: Pick<Business, "workingHours" | "timezone">): string | null {
  if (!value.enabled) return null;
  const hours = (new Date(pickupEnd).getTime() - new Date(pickupStart).getTime()) / 3_600_000;
  // Шаблон хранит только время суток: окно длиннее 16 часов (или «на несколько дней») им не описать.
  if (hours > SCHEDULE_RULES.MAX_WINDOW_HOURS) return `Автовыкладка — для окон не длиннее ${SCHEDULE_RULES.MAX_WINDOW_HOURS} часов`;
  const timing = { daysOfWeek: value.daysOfWeek, pickupStartTime: timeOf(pickupStart), pickupEndTime: timeOf(pickupEnd), publishLeadMinutes: value.publishLeadMinutes, timezone: browserTimeZone(), endsOn: value.endsOn || null };
  const timingProblem = validateScheduleTiming(timing);
  if (timingProblem) return timingProblem;
  if (business?.workingHours) {
    if (timing.timezone !== business.timezone) return `Автовыкладка работает по часовому поясу заведения (${business.timezone}), а на этом устройстве — ${timing.timezone}`;
    return scheduleHoursProblem(business.workingHours, timing);
  }
  return null;
}

/**
 * «Повторять автоматически»: переключатель, а под ним дни недели полосой, за сколько до начала выкладывать и до какой даты.
 * Часы берутся из блока «Самовывоз» выше, второй раз их не вводят. Внизу — предпросмотр ближайших выкладок: владелец видит
 * результат, а не абстрактную настройку.
 */
export function RepeatFields({ idPrefix, value, onChange, pickupStart, pickupEnd, business }: RepeatFieldsProps) {
  const timeZone = browserTimeZone();
  const pickupStartTime = timeOf(pickupStart);
  const pickupEndTime = timeOf(pickupEnd);
  const firstDate = dateOf(pickupStart);
  const error = repeatError(value, pickupStart, pickupEnd, business);
  const upcoming = useMemo(() => {
    if (!value.enabled || error) return [];
    const timing = { daysOfWeek: value.daysOfWeek, pickupStartTime, pickupEndTime, publishLeadMinutes: value.publishLeadMinutes, timezone: timeZone, endsOn: value.endsOn || null };
    return upcomingOccurrences(timing, Date.now(), 6).filter((o) => o.date !== firstDate).slice(0, 4);
  }, [value, error, pickupStartTime, pickupEndTime, timeZone, firstDate]);

  return (
    <div className="repeat" role="group" aria-label="Автовыкладка">
      <label className="switch-row">
        <input id={`${idPrefix}-repeat`} type="checkbox" checked={value.enabled} onChange={(event) => onChange({ ...value, enabled: event.target.checked })} />
        <span className="switch" aria-hidden="true" />
        <span className="switch-text">
          <b>Повторять автоматически</b>
          <small>Платформа сама выложит эту позицию в выбранные дни, в те же часы и с теми же ценой, скидкой, количеством и составом.</small>
        </span>
      </label>

      {value.enabled ? (
        <div className="repeat-body">
          <DayChips idPrefix={idPrefix} value={value.daysOfWeek} onChange={(daysOfWeek) => onChange({ ...value, daysOfWeek })} />

          <ChoiceGroup
            id={`${idPrefix}-lead`}
            className="lead-tiles"
            label="Показывать на витрине"
            value={value.publishLeadMinutes}
            onChange={(publishLeadMinutes) => onChange({ ...value, publishLeadMinutes })}
            options={LEAD_OPTIONS.map((o) => ({ value: o.minutes, label: o.short }))}
          />
          <div className="field">
            <label htmlFor={`${idPrefix}-ends`}>Повторять до (необязательно)</label>
            <input id={`${idPrefix}-ends`} type="date" value={value.endsOn} onChange={(event) => onChange({ ...value, endsOn: event.target.value })} />
          </div>

          {error ? (
            <FieldAlert>{error}</FieldAlert>
          ) : (
            <div className="repeat-summary" aria-live="polite">
              <strong>
                {describeDays(value.daysOfWeek)}, {pickupStartTime}–{pickupEndTime}
              </strong>
              <span className="repeat-zone"> (по времени {timeZone})</span>
              {upcoming.length > 0 ? (
                <ul>
                  {upcoming.map((o) => (
                    <li key={o.date}>
                      Дальше: {formatOccurrenceDate(o.pickupStart, timeZone)}, {formatClock(o.pickupStart, timeZone)}–{formatClock(o.pickupEnd, timeZone)} · появится на витрине в {formatClock(o.publishAt, timeZone)}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
