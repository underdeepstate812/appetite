/**
 * Пружины для «Cookie bite» — тот же движок, что в исходнике (shared/motion.js на designbookmark.com): x тянется к t,
 * жёсткость k и затухание c. Значения пружин взяты из его tokens.css БЕЗ изменений, поэтому движение то же самое.
 */
export interface Spring {
  x: number;
  v: number;
  t: number;
  k: number;
  c: number;
}

/** [жёсткость, затухание] из tokens.css (--spring-*). */
export const SPRINGS = {
  /** иконка или число «выскакивает» при выборе (--spring-pop) */
  pop: [520, 16],
  /** приземление на значение, один небольшой перелёт (--spring-settle) */
  settle: [280, 22],
  /** большие перемещения: панели, весь компонент целиком (--spring-soft) */
  soft: [260, 24],
  /** прозрачность и мелкие сдвиги (--spring-fade) */
  fade: [420, 32],
} as const satisfies Record<string, readonly [number, number]>;

export const prefersReducedMotion = (): boolean => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const makeSpring = (x: number, k = 400, c = 30): Spring => ({ x, v: 0, t: x, k, c });

/** При reduce-motion затухание критическое (2·√k): пружина доходит до цели без отскока и качания. */
export const tuneSpring = (spring: Spring, k: number, c: number, reduced: boolean) => {
  spring.k = k;
  spring.c = reduced ? 2 * Math.sqrt(k) : c;
};

export const stepSpring = (spring: Spring, dt: number) => {
  const acceleration = -spring.k * (spring.x - spring.t) - spring.c * spring.v;
  spring.v += acceleration * dt;
  spring.x += spring.v * dt;
};

export const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
