/**
 * Заливка кнопок от курсора: скрипт только пишет в кнопку точку входа (--fx, --fy) и радиус до дальнего угла (--reach),
 * а рисует и анимирует всё CSS (блок «Buttons» в global.css). Один делегированный слушатель на документ.
 */
const FILL_SELECTOR = ".btn";

function setFillOrigin(button: HTMLElement, event: PointerEvent) {
  const box = button.getBoundingClientRect();
  const x = Math.min(Math.max(event.clientX - box.left, 0), box.width);
  const y = Math.min(Math.max(event.clientY - box.top, 0), box.height);
  const reach = Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y)) + 2;
  button.style.setProperty("--fx", `${x.toFixed(1)}px`);
  button.style.setProperty("--fy", `${y.toFixed(1)}px`);
  button.style.setProperty("--reach", `${reach.toFixed(1)}px`);
}

export function installPointerFx(target: Document = document): () => void {
  const handle = (event: Event) => {
    const pointer = event as PointerEvent;
    const button = (pointer.target as Element | null)?.closest?.(FILL_SELECTOR);
    if (button instanceof HTMLElement) setFillOrigin(button, pointer);
  };
  const types = ["pointerover", "pointerdown", "pointerout"] as const;
  for (const type of types) target.addEventListener(type, handle, { passive: true });
  return () => {
    for (const type of types) target.removeEventListener(type, handle);
  };
}
