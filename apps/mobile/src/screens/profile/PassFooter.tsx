import React, { useMemo } from "react";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Svg, { Rect } from "react-native-svg";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/ThemeProvider";
import { passBars, passSerial } from "../../utils/pass";

const HEIGHT = 34;

/**
 * Подвязка корешка: номер пропуска и штрих-код. Оба выводятся из id пользователя, поэтому рисунок — именно этого
 * пропуска, а не картинка-заполнитель. Чисто декоративный знак принадлежности: скринридеру достаточно номера.
 */
export function PassFooter({ userId }: { userId: string | undefined }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const serial = passSerial(userId);
  const { width: screenWidth } = useWindowDimensions();
  // На узком экране (320) номер и 42 штриха в одну строку не помещаются — штрихов меньше, рисунок всё равно из id.
  const count = screenWidth < 360 ? 26 : 42;
  const bars = useMemo(() => passBars(userId, count), [userId, count]);
  let x = 0;
  const rects = bars.map((w, i) => {
    const rect = { x, w, i };
    x += w + 1.6;
    return rect;
  });
  const width = x;

  return (
    <View style={styles.row}>
      <Text style={[theme.fonts.heavy, styles.serial, { color: theme.colors.textMuted }]}>{t("profile.passNo", { serial })}</Text>
      <View style={styles.code} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" {...({ "aria-hidden": true } as object)}>
        <Svg width={width} height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`}>
          {rects.map(({ x: rx, w, i }) => (
            <Rect key={i} x={rx} y={0} width={w} height={HEIGHT} fill={theme.colors.textMuted} fillOpacity={0.6} />
          ))}
        </Svg>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 12 },
  serial: { flexShrink: 0, fontSize: 15, lineHeight: 20, letterSpacing: 1.5, fontVariant: ["tabular-nums"] },
  code: { opacity: 0.9 },
});
