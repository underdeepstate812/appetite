import React from "react";
import Svg, { Circle, Path } from "react-native-svg";

export type DockIconName = "now" | "map" | "orders" | "eco" | "profile";

interface DockIconProps {
  name: DockIconName;
  size?: number;
  color: string;
  /** Цвет «искры» — единственной яркой детали иконки; загорается только на активной вкладке. */
  dot: string;
  active: boolean;
  /** Цвет подложки дока: прорезь на залитой иконке рисуется им, поэтому знак читается как вырез, а не как вторая заливка. */
  cut?: string;
}

/**
 * Пять вкладок — пять знаков с понятным предметом: «Сейчас» — язычок пламени (то, что горит), «Карта» — метка,
 * «Заказы» — бумажный пакет с галочкой (забрать с собой), «Эко» — лист, «Профиль» — силуэт человека.
 * Неактивная — контур 2 px; активная — сплошная заливка цветом акцента, а деталь внутри (центр метки, язычок, галочка,
 * жилка листа) становится вырезом. Эмбер-искра есть только у «Сейчас» и «Карты»: там время и место горят буквально.
 */
export function DockIcon({ name, size = 26, color, dot, active, cut = "#FFFFFF" }: DockIconProps) {
  const fill = active ? color : "none";
  const line = { stroke: color, strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  // Деталь внутри формы: на залитой иконке — вырез цветом подложки, на контурной — обычная линия.
  const inner = { stroke: active ? cut : color, strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" };

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {name === "now" ? (
        <>
          <Path
            d="M12.4 2.8 C12.4 2.8 5.8 7.9 5.8 14 A6.2 6.2 0 0 0 18.2 14 C18.2 11.6 17.2 9.9 15.9 8.5 C15.7 10 14.9 11 13.7 11.3 C14.2 8.6 13.7 5.2 12.4 2.8 Z"
            fill={fill}
            {...line}
          />
          <Circle cx={12} cy={15.4} r={2.1} fill={active ? dot : "none"} stroke={active ? "none" : color} strokeWidth={2} />
        </>
      ) : null}

      {name === "map" ? (
        <>
          <Path d="M12 21.2 C12 21.2 4.8 14.9 4.8 9.6 A7.2 7.2 0 0 1 19.2 9.6 C19.2 14.9 12 21.2 12 21.2 Z" fill={fill} {...line} />
          <Circle cx={12} cy={9.6} r={2.7} fill={active ? dot : "none"} stroke={active ? "none" : color} strokeWidth={2} />
        </>
      ) : null}

      {name === "orders" ? (
        <>
          <Path d="M9 8.6 V7.2 A3 3 0 0 1 15 7.2 V8.6" {...line} fill="none" />
          <Path d="M4.6 8.6 H19.4 L20.2 19 A1.7 1.7 0 0 1 18.5 20.8 H5.5 A1.7 1.7 0 0 1 3.8 19 Z" fill={fill} {...line} />
          <Path d="M8.9 14.4 L11.2 16.7 L15.3 12.3" {...inner} />
        </>
      ) : null}

      {name === "eco" ? (
        <>
          <Path d="M4.8 19.2 C4.8 10.8 9.8 5 19.6 4.4 C19.6 14 14.2 19.6 4.8 19.2 Z" fill={fill} {...line} />
          <Path d="M4.8 19.2 L13 11" {...inner} />
        </>
      ) : null}

      {name === "profile" ? (
        <>
          <Circle cx={12} cy={8} r={3.8} fill={fill} {...line} />
          <Path d="M4.6 20.4 C4.6 16.2 7.8 13.9 12 13.9 C16.2 13.9 19.4 16.2 19.4 20.4 Z" fill={fill} {...line} />
        </>
      ) : null}
    </Svg>
  );
}
