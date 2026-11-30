import { SPRINGS, clamp, makeSpring, prefersReducedMotion, stepSpring, tuneSpring, type Spring } from "./springs";

export type CookieChoice = "accept" | "decline";

export interface CookieBiteElements {
  banner: HTMLElement;
  body: HTMLElement;
  cookie: SVGSVGElement;
  bites: SVGGElement;
  crumbs: HTMLElement;
  yes: HTMLButtonElement;
  no: HTMLButtonElement;
  done: HTMLElement;
  message: HTMLElement;
  tick: SVGPathElement;
}

export interface CookieBiteOptions {
  acceptedMessage: string;
  declinedMessage: string;
  /** Баннер сложился в плашку и пора решать, что дальше (в проекте — убрать его; в превью — открыть заново). */
  onResolve: (choice: CookieChoice) => void;
  /** Само по себе принимать и отклонять по очереди, пока никто не нажал (только для превью). */
  autoplay?: boolean;
  /** После складывания открыться снова со свежим печеньем (как в исходнике) — для превью. */
  loop?: boolean;
}

const NS = "http://www.w3.org/2000/svg";

/**
 * «Cookie bite»: «Принять» съедает печенье тремя укусами (вырезы в маске на пружинах, следы зубов, качание, падающие крошки),
 * «Не сейчас» — печенье скатывается за край карточки и падает. В обоих случаях карточка пружинно сворачивается в строку
 * с галочкой, которая сама дорисовывается. Порт исходника с designbookmark.com: те же пружины, тайминги и формулы.
 * Возвращает функцию остановки (снимает rAF, таймеры и слушатели).
 */
export function runCookieBite(els: CookieBiteElements, options: CookieBiteOptions): () => void {
  const reduced = prefersReducedMotion();
  const { banner, body, cookie, bites: bitesGroup, crumbs: crumbsEl, yes, no, done, message, tick } = els;

  // --- таймеры в «времени симуляции» (как after() в исходнике)
  const timers: { t: number; fn: () => void }[] = [];
  const after = (seconds: number, fn: () => void) => timers.push({ t: seconds, fn });

  const S = (x: number, k: number, c: number): Spring => {
    const spring = makeSpring(x, k, c);
    tuneSpring(spring, k, c, reduced);
    return spring;
  };
  const tune = (spring: Spring, k: number, c: number) => tuneSpring(spring, k, c, reduced);

  // три укуса: круглый вырез по краю и три «следа зубов» на его внутренней кромке
  const BITES = [-42, 28, 196].map((angle) => {
    const r = (angle * Math.PI) / 180;
    const cx = 32 + Math.cos(r) * 30;
    const cy = 32 + Math.sin(r) * 30;
    const parts: [number, number, number][] = [[cx, cy, 13]];
    [-52, 0, 52].forEach((t) => {
      const q = r + Math.PI + (t * Math.PI) / 180;
      parts.push([cx + Math.cos(q) * 11.5, cy + Math.sin(q) * 11.5, 5.2]);
    });
    const circles = parts.map(() => bitesGroup.appendChild(document.createElementNS(NS, "circle")));
    return { parts, circles, s: S(0, 700, 22), x: cx, y: cy };
  });

  const crumbs = Array.from({ length: 18 }, () => ({ el: crumbsEl.appendChild(document.createElement("i")), life: 0, x: 0, y: 0, vx: 0, vy: 0, r: 0, vr: 0 }));
  let crumbIndex = 0;

  const M = S(0, ...SPRINGS.soft); // 0 — баннер, 1 — плашка
  const WW = S(0, ...SPRINGS.soft);
  const HH = S(0, 230, 22);
  const CS = S(1, ...SPRINGS.pop); // масштаб печенья
  const CR = S(0, 190, 9); // качание печенья
  const CY = S(0, ...SPRINGS.settle); // печенье падает на тарелку
  const PY = S(1, ...SPRINGS.pop); // нажатие «Принять»
  const PN = S(1, ...SPRINGS.pop); // нажатие «Не сейчас»
  const TK = S(0, 160, 20); // галочка дорисовывается

  let W0 = 0;
  let H0 = 0;
  let W1 = 0;
  let busy = false;
  let flick: { x: number; y: number; vx: number; vy: number } | null = null;
  let clock = 0;
  let userUntil = 0;
  let turn = 0;
  let lastChoice: CookieChoice = "accept";
  let stopped = false;

  function measure() {
    W0 = Math.min(340, document.documentElement.clientWidth - 32);
    body.style.width = `${W0}px`;
    H0 = body.offsetHeight;
    W1 = done.offsetWidth;
    WW.t = M.t ? W1 : W0;
    HH.t = M.t ? 44 : H0;
    if (!WW.x) {
      WW.x = WW.t;
      HH.x = HH.t;
    }
  }
  measure();
  window.addEventListener("resize", measure);
  void document.fonts?.ready?.then(() => !stopped && measure());

  function spray(x: number, y: number, count: number, power: number) {
    for (let i = 0; i < count; i += 1) {
      const c = crumbs[crumbIndex++ % crumbs.length];
      const a = Math.random() * Math.PI * 2;
      c.life = 0.75 + Math.random() * 0.35;
      c.x = x - 32;
      c.y = y - 32;
      c.vx = Math.cos(a) * power * (0.4 + Math.random());
      c.vy = -Math.abs(Math.sin(a)) * power * (0.6 + Math.random()) - 40;
      c.r = 0;
      c.vr = (Math.random() - 0.5) * 900;
    }
  }
  function bite(i: number) {
    const b = BITES[i];
    b.s.t = 1;
    CR.v += (i % 2 ? -1 : 1) * 520;
    CS.x = 0.86;
    spray(b.x, b.y, 5, 150);
  }
  function fold(text: string, ok: boolean, choice: CookieChoice) {
    message.textContent = text;
    done.classList.toggle("is-yes", ok);
    W1 = done.offsetWidth;
    M.t = 1;
    WW.t = W1;
    HH.t = 44;
    TK.x = 0;
    TK.t = 0;
    lastChoice = choice;
    after(0.28, () => {
      TK.t = 1;
    });
    after(2.1, resolve);
  }
  function open() {
    BITES.forEach((b) => {
      b.s.x = 0;
      b.s.t = 0;
      b.s.v = 0;
    });
    flick = null;
    CS.x = 0.4;
    CS.t = 1;
    CS.v = 0;
    CR.x = 0;
    CR.v = 0;
    CY.x = -46;
    CY.v = 0;
    CY.t = 0;
    M.t = 0;
    WW.t = W0;
    HH.t = H0;
    after(0.5, () => {
      busy = false;
    });
  }
  function resolve() {
    options.onResolve(lastChoice);
    if (options.loop) open();
  }
  function accept() {
    if (busy) return;
    busy = true;
    PY.x = 0.92;
    [0, 1, 2].forEach((i) => after(0.1 + i * 0.27, () => bite(i)));
    after(0.1 + 3 * 0.27, () => {
      tune(CS, 600, 34);
      CS.t = 0;
      spray(32, 32, 6, 110);
    });
    after(1.2, () => {
      tune(CS, ...SPRINGS.pop);
      fold(options.acceptedMessage, true, "accept");
    });
  }
  function decline() {
    if (busy) return;
    busy = true;
    PN.x = 0.92;
    flick = { x: 0, y: 0, vx: -60, vy: 0 }; // скатывается за левый край карточки и падает
    after(0.8, () => fold(options.declinedMessage, false, "decline"));
  }

  const onYes = () => {
    userUntil = clock + 8;
    accept();
  };
  const onNo = () => {
    userUntil = clock + 8;
    decline();
  };
  yes.addEventListener("click", onYes);
  no.addEventListener("click", onNo);

  if (options.autoplay) {
    const auto = () => {
      if (clock >= userUntil && !busy) (turn++ % 2 ? decline : accept)();
      after(1.5, auto);
    };
    auto();
  }

  function frame(dt: number) {
    clock += dt;
    [M, WW, HH, CS, CR, CY, PY, PN, TK].forEach((s) => stepSpring(s, dt));
    BITES.forEach((b) => stepSpring(b.s, dt));
    if (flick) {
      flick.vx -= 620 * dt;
      flick.x += flick.vx * dt;
      if (flick.x < -46) {
        flick.vy += 1500 * dt;
        flick.y += flick.vy * dt;
      }
    }
    crumbs.forEach((c) => {
      if (c.life <= 0) return;
      c.life -= dt;
      c.vy += 900 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.r += c.vr * dt;
    });
  }

  function render() {
    const m = clamp(M.x, 0, 1);
    banner.style.width = `${WW.x.toFixed(1)}px`;
    banner.style.height = `${HH.x.toFixed(1)}px`;
    banner.style.transform = `translateX(${(-WW.x / 2).toFixed(1)}px)`;
    banner.style.borderRadius = `${Math.min(22, HH.x / 2).toFixed(1)}px`;
    body.style.opacity = clamp(1 - m * 2.2, 0, 1).toFixed(3);
    body.style.transform = `translate(${((WW.x - W0) / 2).toFixed(1)}px,${((HH.x - H0) / 2).toFixed(1)}px)`;
    body.style.pointerEvents = m > 0.1 ? "none" : "auto";
    // открытым печенью и крошкам можно выходить за карточку; пока она складывается — нет
    banner.style.overflow = M.t || m > 0.01 ? "hidden" : "visible";
    const d = clamp(m * 2.2 - 1.2, 0, 1);
    done.style.opacity = d.toFixed(3);
    done.style.transform = `translate(-50%,-50%) translateY(${((1 - d) * 8).toFixed(2)}px)`;
    tick.style.strokeDashoffset = (1 - clamp(TK.x, 0, 1)).toFixed(4);
    BITES.forEach((b) =>
      b.parts.forEach((p, i) => {
        const k = Math.max(0, b.s.x);
        b.circles[i].setAttribute("cx", p[0].toFixed(2));
        b.circles[i].setAttribute("cy", p[1].toFixed(2));
        b.circles[i].setAttribute("r", (p[2] * k).toFixed(2));
      })
    );
    const fx = flick ? flick.x : 0;
    const fy = flick ? flick.y : 0;
    cookie.style.transform = `translate(${fx.toFixed(1)}px,${(fy + CY.x).toFixed(1)}px) rotate(${(CR.x * 0.012 + fx / 28).toFixed(4)}rad) scale(${Math.max(0, CS.x).toFixed(4)})`;
    crumbs.forEach((c) => {
      const o = c.life <= 0 ? 0 : Math.min(1, c.life * 3);
      c.el.style.opacity = o.toFixed(2);
      if (o) c.el.style.transform = `translate(${(32 + c.x).toFixed(1)}px,${(32 + c.y).toFixed(1)}px) rotate(${c.r.toFixed(0)}deg)`;
    });
    yes.style.transform = `scale(${PY.x.toFixed(4)})`;
    no.style.transform = `scale(${PN.x.toFixed(4)})`;
  }

  let last = performance.now();
  let raf = 0;
  function loop(now: number) {
    if (stopped) return;
    const dt = Math.min((now - last) / 1000, 1 / 30);
    last = now;
    for (let i = timers.length - 1; i >= 0; i -= 1) {
      timers[i].t -= dt;
      if (timers[i].t <= 0) timers.splice(i, 1)[0].fn();
    }
    const sub = 4;
    for (let k = 0; k < sub; k += 1) frame(dt / sub);
    render();
    raf = requestAnimationFrame(loop);
  }
  render();
  raf = requestAnimationFrame(loop);

  return () => {
    stopped = true;
    cancelAnimationFrame(raf);
    window.removeEventListener("resize", measure);
    yes.removeEventListener("click", onYes);
    no.removeEventListener("click", onNo);
    timers.length = 0;
    bitesGroup.replaceChildren();
    crumbsEl.replaceChildren();
  };
}
