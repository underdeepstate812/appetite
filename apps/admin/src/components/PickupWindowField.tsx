import { OFFER_WINDOW_RULES, type Business } from "@apetite/shared";
import { ChoiceGroup } from "./ChoiceGroup";
import { FieldAlert } from "./FieldAlert";
import { TimeRangeField } from "./TimeRangeField";
import { dayHoursLabel } from "../utils/hours";
import { composeWindow, dayTile, localDate, openBands, shiftDate } from "../utils/pickupWindow";
import { browserTimeZone, dateOf, timeOf } from "../utils/schedule";

interface PickupWindowFieldProps {
  /** Значения datetime-local: «ГГГГ-ММ-ДД ЧЧ:ММ». */
  start: string;
  end: string;
  onChange: (start: string, end: string) => void;
  business: Pick<Business, "workingHours" | "timezone">;
  /** Ошибка окна (та же проверка, что при отправке формы) — показываем сразу под полем. */
  problem: string | null;
}

/**
 * Когда забирать: день плиткой («Сегодня», «Завтра») и время «с — до» с линейкой суток — один блок вместо двух полей даты-и-времени.
 * Оффер живёт не дольше суток, поэтому календарь здесь не нужен: выбор из двух дней. Если у редактируемого оффера дата другая,
 * она появляется третьей плиткой. Наружу уходят те же две строки datetime-local, так что остальная логика формы не меняется.
 */
export function PickupWindowField({ start, end, onChange, business, problem }: PickupWindowFieldProps) {
  const today = localDate(new Date());
  const date = dateOf(start) || today;
  const days = [today, shiftDate(today, 1)];
  if (!days.includes(date)) days.push(date);
  days.sort();

  const changeDay = (next: string) => {
    const window = composeWindow(next, timeOf(start), timeOf(end));
    onChange(window.start, window.end);
  };
  const changeTimes = (startTime: string, endTime: string) => {
    const window = composeWindow(date, startTime, endTime);
    onChange(window.start, window.end);
  };

  const hours = dayHoursLabel(business.workingHours, business.timezone, new Date(start).getTime());
  const bands = openBands(business.workingHours, business.timezone, browserTimeZone(), date);

  return (
    <div className="when" role="group" aria-label="Самовывоз">
      <ChoiceGroup
        id="pickup-day"
        className="day-tiles"
        label="День самовывоза"
        value={date}
        onChange={changeDay}
        options={days.map((value) => ({ value, ...dayTile(value, today) }))}
      />
      <TimeRangeField idPrefix="pickup" start={timeOf(start)} end={timeOf(end)} onChange={changeTimes} bands={bands} invalid={!!problem} />
      <p className="when-hint" data-testid="window-hint">
        {hours ? (
          <>
            Часы работы в этот день: <b>{hours}</b>.{" "}
          </>
        ) : null}
        Окно — до {OFFER_WINDOW_RULES.MAX_WINDOW_HOURS} часов, конец — в течение суток.
      </p>
      {problem ? (
        <FieldAlert role="status" testId="window-problem">
          {problem}
        </FieldAlert>
      ) : null}
    </div>
  );
}
