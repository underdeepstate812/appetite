import React, { useState } from "react";
import { StyleSheet, View, type LayoutChangeEvent } from "react-native";
import { useTheme } from "../../theme/ThemeProvider";

const CARD_RADIUS = 28;
/** Радиус выреза-«проколки» по бокам линии отрыва. */
const NOTCH = 12;

/**
 * Профиль как билет-пропуск: лицевая часть (кто ты и сколько спас) и корешок с личными данными разделены линией отрыва —
 * пунктир с двумя вырезами по краям, как у билета заказа (тот же язык, что PickupTicket). Без заливок и рамок:
 * билет отделяют от страницы подложка и тень, а лицом служит обрезанная буква имени внутри лицевой части.
 * Внизу корешка — необязательная подвязка (номер пропуска и штрих-код).
 */
export function PassCard({ hero, stub, footer }: { hero: React.ReactNode; stub: React.ReactNode; footer?: React.ReactNode }) {
  const theme = useTheme();
  const [heroHeight, setHeroHeight] = useState(0);
  const shadow = theme.mode === "dark" ? "0 24px 48px rgba(0,0,0,0.55)" : "0 24px 48px rgba(22,32,30,0.14), 0 2px 6px rgba(22,32,30,0.06)";

  const onHeroLayout = (event: LayoutChangeEvent) => {
    const height = Math.round(event.nativeEvent.layout.height);
    setHeroHeight((current) => (current === height ? current : height));
  };

  return (
    // Тень — на внешней обёртке: overflow:hidden на внутренней иначе срезает её на iOS.
    <View style={{ borderRadius: CARD_RADIUS, boxShadow: shadow }}>
      <View style={[styles.card, { backgroundColor: theme.colors.surfaceElevated }]}>
        <View style={styles.hero} onLayout={onHeroLayout}>
          {hero}
        </View>

        {/* Линия отрыва: пунктир и два выреза под цвет страницы — «билет» держится за корешок. */}
        {heroHeight > 0 ? (
          <>
            <View pointerEvents="none" style={[styles.perf, { top: heroHeight, borderTopColor: `${theme.colors.textMuted}73` }]} />
            <View pointerEvents="none" style={[styles.notch, { top: heroHeight - NOTCH + 1, left: -NOTCH, backgroundColor: theme.colors.background }]} />
            <View pointerEvents="none" style={[styles.notch, { top: heroHeight - NOTCH + 1, right: -NOTCH, backgroundColor: theme.colors.background }]} />
          </>
        ) : null}

        <View style={styles.stub}>{stub}</View>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: CARD_RADIUS, overflow: "hidden" },
  hero: { overflow: "hidden" },
  perf: { position: "absolute", left: 20, right: 20, height: 0, borderTopWidth: 2, borderStyle: "dashed" },
  notch: { position: "absolute", width: NOTCH * 2, height: NOTCH * 2, borderRadius: NOTCH },
  stub: { paddingHorizontal: 24, paddingTop: 16 },
  footer: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 28 },
});
