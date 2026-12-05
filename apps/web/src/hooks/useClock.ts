import { useEffect, useState } from "react";

/** Часы:минуты по формату браузера (24 ч или 12 ч), как в статус-баре iPhone: без AM/PM и без ведущего нуля у 12-часового формата. */
export function formatClock(date: Date): string {
  const parts = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).formatToParts(date);
  const hour = parts.find((part) => part.type === "hour")?.value ?? String(date.getHours());
  const minute = parts.find((part) => part.type === "minute")?.value ?? String(date.getMinutes()).padStart(2, "0");
  return `${hour}:${minute}`;
}

/**
 * Время из браузера, которое меняется ровно в начале каждой минуты: таймер ставится на остаток до следующей минуты,
 * а не на фиксированные 60 секунд, поэтому цифры не отстают. Возвращает вкладку к жизни и после сна (visibilitychange).
 */
export function useClock(): string {
  const [time, setTime] = useState(() => formatClock(new Date()));
  useEffect(() => {
    let timer = 0;
    const tick = () => {
      setTime(formatClock(new Date()));
      timer = window.setTimeout(tick, 60000 - (Date.now() % 60000) + 50);
    };
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      window.clearTimeout(timer);
      tick();
    };
    timer = window.setTimeout(tick, 60000 - (Date.now() % 60000) + 50);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  return time;
}
