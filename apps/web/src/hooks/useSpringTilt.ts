import { useEffect, type RefObject } from "react";
import { clamp, makeSpring, prefersReducedMotion, SPRINGS, stepSpring, tuneSpring } from "../components/cookie-bite/springs";

/**
 * Живой наклон карточки под курсором на пружинах «Cookie bite» (те же жёсткость и затухание, что в tokens.css):
 * при наведении карточка чуть приподнимается и поворачивается к курсору, блик едет за ним, при уходе пружинно возвращается.
 * Только мышь (на тач-экранах наведения нет) и только без «уменьшить движение». Пишет CSS-переменные --rx --ry --lift --mx --my --glare
 * прямо в стиль элемента, без перерисовки React.
 */
export function useSpringTilt(ref: RefObject<HTMLElement | null>, { max = 7, lift = -4 }: { max?: number; lift?: number } = {}) {
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion() || typeof window.matchMedia !== "function" || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const rx = makeSpring(0);
    const ry = makeSpring(0);
    const up = makeSpring(0);
    const glare = makeSpring(0);
    for (const spring of [rx, ry, up]) tuneSpring(spring, SPRINGS.settle[0], SPRINGS.settle[1], false);
    tuneSpring(glare, SPRINGS.fade[0], SPRINGS.fade[1], false);
    let mx = 50;
    let my = 50;
    let raf = 0;
    let last = 0;

    const write = () => {
      el.style.setProperty("--rx", `${rx.x.toFixed(2)}deg`);
      el.style.setProperty("--ry", `${ry.x.toFixed(2)}deg`);
      el.style.setProperty("--lift", `${up.x.toFixed(2)}px`);
      el.style.setProperty("--glare", clamp(glare.x, 0, 1).toFixed(3));
      el.style.setProperty("--mx", `${mx.toFixed(1)}%`);
      el.style.setProperty("--my", `${my.toFixed(1)}%`);
    };
    const frame = (time: number) => {
      const dt = Math.min(1 / 30, (time - last) / 1000 || 1 / 60);
      last = time;
      for (let i = 0; i < 4; i++) for (const spring of [rx, ry, up, glare]) stepSpring(spring, dt / 4);
      write();
      const still = [rx, ry, up, glare].every((spring) => Math.abs(spring.x - spring.t) < 0.01 && Math.abs(spring.v) < 0.01);
      raf = still ? 0 : requestAnimationFrame(frame);
    };
    const kick = () => {
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const box = el.getBoundingClientRect();
      const px = clamp((event.clientX - box.left) / box.width, 0, 1);
      const py = clamp((event.clientY - box.top) / box.height, 0, 1);
      ry.t = (px - 0.5) * 2 * max;
      rx.t = -(py - 0.5) * 2 * max;
      up.t = lift;
      glare.t = 1;
      mx = px * 100;
      my = py * 100;
      kick();
    };
    const onLeave = () => {
      rx.t = ry.t = up.t = glare.t = 0;
      kick();
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      cancelAnimationFrame(raf);
    };
  }, [ref, max, lift]);
}
