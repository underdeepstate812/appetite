import { useEffect, useId, useRef } from "react";
import { runCookieBite, type CookieChoice } from "./engine";
import "./cookie-bite.css";

export interface CookieBiteProps {
  title: string;
  text: string;
  acceptLabel: string;
  declineLabel: string;
  /** Необязательная ссылка-кнопка «Настроить»: открывает детальный выбор вместо общего согласия. */
  detailsLabel?: string;
  onDetails?: () => void;
  /** Подпись на плашке после «Принять» / после «Не сейчас». */
  acceptedMessage: string;
  declinedMessage: string;
  /** Баннер сложился в плашку: выбор сделан, можно убирать компонент. */
  onResolve: (choice: CookieChoice) => void;
  /** Название области для скринридера. */
  regionLabel?: string;
  autoplay?: boolean;
  loop?: boolean;
}

/**
 * Баннер с настоящим печеньем («Cookie bite» с designbookmark.com, перенесён на React): «Принять» съедает печенье
 * тремя укусами, «Не сейчас» — сбрасывает его с карточки; дальше баннер пружинно сворачивается в строку с галочкой.
 * Прижат к низу экрана по центру, поверх страницы, но ниже модальных окон. Один экземпляр на страницу.
 */
export function CookieBite({ title, text, acceptLabel, declineLabel, detailsLabel, onDetails, acceptedMessage, declinedMessage, onResolve, regionLabel = "Уведомление о хранении данных", autoplay, loop }: CookieBiteProps) {
  // id градиентов и маски в SVG — уникальные (дубли id ломают заливку при нескольких экземплярах на странице)
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const banner = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const cookie = useRef<SVGSVGElement>(null);
  const bites = useRef<SVGGElement>(null);
  const crumbs = useRef<HTMLElement>(null);
  const yes = useRef<HTMLButtonElement>(null);
  const no = useRef<HTMLButtonElement>(null);
  const done = useRef<HTMLDivElement>(null);
  const message = useRef<HTMLSpanElement>(null);
  const tick = useRef<SVGPathElement>(null);
  // колбэк читаем из ref: родитель может пересоздавать функцию на каждом рендере, а движок запускается один раз
  const resolveRef = useRef(onResolve);
  resolveRef.current = onResolve;

  useEffect(() => {
    const els = { banner: banner.current, body: body.current, cookie: cookie.current, bites: bites.current, crumbs: crumbs.current, yes: yes.current, no: no.current, done: done.current, message: message.current, tick: tick.current };
    if (Object.values(els).some((el) => !el)) return;
    return runCookieBite(els as Parameters<typeof runCookieBite>[0], { acceptedMessage, declinedMessage, autoplay, loop, onResolve: (choice) => resolveRef.current(choice) });
    // сообщения и режимы задаются при монтировании; перезапускать анимацию из-за смены подписи не нужно
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="cb-stage">
      <div className="cb-banner" ref={banner} role="region" aria-label={regionLabel}>
        <div className="cb-body" ref={body}>
          <div className="cb-top">
            <div className="cb-plate">
              <svg className="cb-cookie" ref={cookie} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
                <defs>
                  <radialGradient id={`${uid}-dough`} cx=".34" cy=".26" r=".86">
                    <stop className="cb-d0" offset="0" />
                    <stop className="cb-d1" offset=".5" />
                    <stop className="cb-d2" offset="1" />
                  </radialGradient>
                  <radialGradient id={`${uid}-chip`} cx=".36" cy=".3" r=".8">
                    <stop className="cb-c0" offset="0" />
                    <stop className="cb-c1" offset="1" />
                  </radialGradient>
                  <radialGradient id={`${uid}-dent`} cx=".5" cy=".62" r=".6">
                    <stop className="cb-n0" offset="0" />
                    <stop className="cb-n1" offset="1" />
                  </radialGradient>
                  <mask id={`${uid}-bites`} maskUnits="userSpaceOnUse" x="-8" y="-8" width="80" height="80">
                    <rect className="cb-keep" x="-8" y="-8" width="80" height="80" />
                    <g className="cb-bites" ref={bites} />
                  </mask>
                </defs>
                <g mask={`url(#${uid}-bites)`}>
                  <circle className="cb-edge" cx="32" cy="32" r="30" />
                  <circle fill={`url(#${uid}-dough)`} cx="32" cy="31.2" r="29" />
                  <g fill={`url(#${uid}-dent)`}>
                    <ellipse cx="14" cy="27" rx="3.2" ry="2.4" />
                    <ellipse cx="34" cy="26" rx="2.6" ry="2" />
                    <ellipse cx="50" cy="42" rx="2.8" ry="2.2" />
                    <ellipse cx="27" cy="43" rx="2.2" ry="1.7" />
                  </g>
                  <g fill={`url(#${uid}-chip)`}>
                    <circle cx="22" cy="19" r="4.4" />
                    <circle cx="41" cy="16" r="3.3" />
                    <circle cx="46" cy="31" r="4.2" />
                    <circle cx="30" cy="34" r="3.5" />
                    <circle cx="17" cy="38" r="3.1" />
                    <circle cx="38" cy="48" r="4.4" />
                    <circle cx="24" cy="51" r="2.7" />
                  </g>
                </g>
              </svg>
              <i className="cb-crumbs" ref={crumbs} aria-hidden="true" />
            </div>
            <div className="cb-copy">
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          </div>
          <div className="cb-row">
            <button type="button" className="cb-btn cb-no" ref={no}>
              {declineLabel}
            </button>
            <button type="button" className="cb-btn cb-yes" ref={yes}>
              {acceptLabel}
            </button>
          </div>
          {onDetails ? (
            <button type="button" className="cb-details" onClick={onDetails}>
              {detailsLabel ?? "Настроить"}
            </button>
          ) : null}
        </div>
        <div className="cb-done" ref={done} aria-live="polite">
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path ref={tick} pathLength="1" d="M6 12.5l4 4 8-9" />
          </svg>
          <span ref={message} />
        </div>
      </div>
    </div>
  );
}
