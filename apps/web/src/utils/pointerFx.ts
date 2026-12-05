/**
 * Свет под курсором. Скрипт только пишет в элементы координаты, а рисует и анимирует всё CSS.
 *
 * 1. Заливка кнопок (.btn, .hamburger-btn): --fx, --fy и --reach, точка, откуда по кнопке растёт волна цвета,
 *    и куда она стягивается при уходе курсора (блок «Заливка кнопок» в global.css).
 * 2. Прожектор на карточках и строках меню (SPOT_SELECTOR): --sx и --sy, позиция курсора внутри элемента;
 *    по ней рамка подсвечивается только рядом с курсором (блок «Прожектор» в app.css).
 *
 * Один делегированный слушатель на весь документ, без перерисовки React.
 */
const FILL_SELECTOR = ".btn, .hamburger-btn";
const SPOT_SELECTOR =
  ".show-card, .offer-tile, .step-card, .order-card, .pay-method, .geo-chip, .filters-chip, .doc-pullquote, .mobile-menu-link";

function setFillOrigin(button: HTMLElement, event: PointerEvent) {
  const box = button.getBoundingClientRect();
  const x = Math.min(Math.max(event.clientX - box.left, 0), box.width);
  const y = Math.min(Math.max(event.clientY - box.top, 0), box.height);
  // радиус до самого дальнего угла: круг гарантированно накрывает кнопку целиком
  const reach = Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y)) + 2;
  button.style.setProperty("--fx", `${x.toFixed(1)}px`);
  button.style.setProperty("--fy", `${y.toFixed(1)}px`);
  button.style.setProperty("--reach", `${reach.toFixed(1)}px`);
}

function setSpot(el: HTMLElement, event: PointerEvent) {
  const box = el.getBoundingClientRect();
  el.style.setProperty("--sx", `${(event.clientX - box.left).toFixed(1)}px`);
  el.style.setProperty("--sy", `${(event.clientY - box.top).toFixed(1)}px`);
}

export function installPointerFx(target: Document = document): () => void {
  let frame = 0;
  let pending: PointerEvent | null = null;

  const handleFill = (event: Event) => {
    const pointer = event as PointerEvent;
    const button = (pointer.target as Element | null)?.closest?.(FILL_SELECTOR);
    if (button instanceof HTMLElement) setFillOrigin(button, pointer);
  };
  const flushSpot = () => {
    frame = 0;
    const event = pending;
    pending = null;
    const el = (event?.target as Element | null)?.closest?.(SPOT_SELECTOR);
    if (event && el instanceof HTMLElement) setSpot(el, event);
  };
  const handleSpot = (event: Event) => {
    const pointer = event as PointerEvent;
    if (pointer.pointerType !== "mouse") return;
    pending = pointer;
    if (!frame) frame = requestAnimationFrame(flushSpot);
  };

  const fillTypes = ["pointerover", "pointerdown", "pointerout"] as const;
  const spotTypes = ["pointerover", "pointermove"] as const;
  for (const type of fillTypes) target.addEventListener(type, handleFill, { passive: true });
  for (const type of spotTypes) target.addEventListener(type, handleSpot, { passive: true });
  return () => {
    for (const type of fillTypes) target.removeEventListener(type, handleFill);
    for (const type of spotTypes) target.removeEventListener(type, handleSpot);
    cancelAnimationFrame(frame);
  };
}
