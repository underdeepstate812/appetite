import { WORKING_DAY_KEYS, offerWindowHoursProblem, validateOfferWindow, type Business, type WorkingHours } from "@apetite/shared";

const pad = (n: number) => String(n).padStart(2, "0");
const DAY_MIN = 24 * 60;

/** «ЧЧ:ММ» -> минуты от полуночи. */
export function minutesOf(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

/** Минуты от полуночи -> «ЧЧ:ММ» (1440 и больше заворачиваются на следующие сутки: 1440 = «00:00»). */
export function timeFromMinutes(minutes: number): string {
  const m = ((Math.round(minutes) % DAY_MIN) + DAY_MIN) % DAY_MIN;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

export const isClock = (value: string): boolean => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

/** Дата «ГГГГ-ММ-ДД» в локальном поясе браузера. */
export function localDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Сдвиг даты «ГГГГ-ММ-ДД» на целое число дней (в полдень: переход на летнее время не сбивает сутки). */
export function shiftDate(date: string, days: number): string {
  const next = new Date(`${date}T12:00`);
  next.setDate(next.getDate() + days);
  return localDate(next);
}

/**
 * Окно самовывоза по дате начала и времени суток. «До» не позже «с» — самовывоз кончается на следующие сутки
 * (18:00–02:00), как и в шаблоне автовыкладки. Возвращает значения для <input type="datetime-local">.
 */
export function composeWindow(date: string, startTime: string, endTime: string): { start: string; end: string } {
  return { start: `${date}T${startTime}`, end: `${endTime > startTime ? date : shiftDate(date, 1)}T${endTime}` };
}

/** Ярлык дня для плитки выбора: «Сегодня»/«Завтра» или день недели, снизу — «5 дек». */
export function dayTile(date: string, today: string): { label: string; sub: string } {
  const value = new Date(`${date}T12:00`);
  const short = value.toLocaleDateString("ru-RU", { day: "numeric", month: "short" }).replace(".", "");
  const weekday = value.toLocaleDateString("ru-RU", { weekday: "short" }).replace(".", "");
  if (date === today) return { label: "Сегодня", sub: `${short}, ${weekday}` };
  if (date === shiftDate(today, 1)) return { label: "Завтра", sub: `${short}, ${weekday}` };
  return { label: short, sub: weekday };
}

/** «2 ч», «1 ч 30 мин», «45 мин». */
export function durationLabel(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} мин`;
  return m === 0 ? `${h} ч` : `${h} ч ${m} мин`;
}

/**
 * Когда заведение работает в календарный день date (в минутах от полуночи этого дня, пары [с, по]) — для подсветки на линейке суток.
 * Часы заданы в поясе заведения, линейка рисуется в поясе браузера: если пояса разные, полосу не показываем (null), чтобы не врать.
 * Работа за полночь даёт два куска: вечерний хвост этого дня и утренний хвост прошлого.
 */
export function openBands(hours: WorkingHours | null | undefined, businessTimeZone: string, browserTimeZone: string, date: string): Array<[number, number]> | null {
  if (!hours || businessTimeZone !== browserTimeZone) return null;
  const weekdayOf = (iso: string) => ((new Date(`${iso}T12:00`).getDay() + 6) % 7) + 1;
  const bands: Array<[number, number]> = [];
  const today = hours[WORKING_DAY_KEYS[weekdayOf(date) - 1]];
  const yesterday = hours[WORKING_DAY_KEYS[weekdayOf(shiftDate(date, -1)) - 1]];
  if (yesterday && minutesOf(yesterday.close) < minutesOf(yesterday.open)) bands.push([0, minutesOf(yesterday.close)]);
  if (today) {
    const open = minutesOf(today.open);
    const close = minutesOf(today.close);
    if (open === close) return [[0, DAY_MIN]];
    bands.push([open, close > open ? close : DAY_MIN]);
  }
  return bands;
}

interface WindowCheck {
  /** datetime-local */
  start: string;
  end: string;
  isEdit: boolean;
  /** Окно, которое было у редактируемого оффера (ISO): если его не сдвигали, часы работы не проверяем. */
  original?: { pickupStart: string; pickupEnd: string };
  business: Pick<Business, "workingHours" | "timezone">;
  nowMs?: number;
}

/**
 * Первая ошибка окна самовывоза или null. Одна проверка и для живой подсказки под полем, и для отправки формы:
 * те же правила, что на сервере (окно до 12 часов, конец в пределах суток, часы работы заведения).
 */
export function pickupWindowError({ start, end, isEdit, original, business, nowMs = Date.now() }: WindowCheck): string | null {
  const startMs = new Date(start).getTime();
  const endMs = new Date(end).getTime();
  if (endMs <= startMs) return "Конец окна самовывоза должен быть позже начала";
  if (!isEdit && endMs <= nowMs) return "Окно самовывоза уже закончилось — выбери конец в будущем";
  const windowProblem = validateOfferWindow(startMs, endMs, { nowMs, checkHorizon: endMs > nowMs });
  if (windowProblem) return windowProblem;
  // Часы работы: новый оффер — всегда; правка — только если окно сдвинули (старый оффер за часами можно переименовать).
  const windowMoved = !isEdit || !original || startMs !== new Date(original.pickupStart).getTime() || endMs !== new Date(original.pickupEnd).getTime();
  return windowMoved && endMs > nowMs ? offerWindowHoursProblem(business.workingHours, business.timezone, startMs, endMs) : null;
}
