import type { CSSProperties } from "react";
import "./fire.css";

/**
 * Значок пламени: два языка (внешний и светлая сердцевина) с разным ритмом мерцания; анимируются только scale.
 * Форма и цвета общие с каймой вокруг карточки (fire.css).
 */
export function FireIcon({ size = 14 }: { size?: number }) {
  const style = { "--fire-size": `${size}px` } as CSSProperties;
  return (
    <span className="fire-icon" style={style} aria-hidden="true">
      <span className="fire-flame fire-flame-1" />
      <span className="fire-flame fire-flame-2" />
    </span>
  );
}
