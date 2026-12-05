import React from "react";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useTranslation } from "react-i18next";
import type { EcoSummary } from "@apetite/shared";
import { useTheme } from "../../theme/ThemeProvider";
import { useCountUp } from "../../hooks/useCountUp";
import { DockIcon } from "../../components/icons/DockIcons";

function Stat({ value, decimals, label, color, glyph }: { value: number | null; decimals: number; label: string; color: string; glyph: "points" | "eco" | "orders" }) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  // На узком экране (320) знак рядом с подписью не помещается — остаётся только искра у баллов.
  const showGlyph = width >= 360 || glyph === "points";
  const shown = useCountUp(value ?? 0);

  return (
    <View style={styles.cell}>
      <Text style={[theme.fonts.heavy, styles.value, { color }]} numberOfLines={1} adjustsFontSizeToFit>
        {value === null ? "—" : shown.toFixed(decimals)}
      </Text>
      <View style={styles.labelRow}>
        {/* Знак у подписи — из набора иконок дока (тот же язык, у каждого ровно одна «искра»); у баллов — сама искра. */}
        {!showGlyph ? null : glyph === "points" ? (
          <View style={[styles.spark, { borderColor: theme.colors.textMuted }]}><View style={[styles.sparkCore, { backgroundColor: theme.colors.textMuted }]} /></View>
        ) : (
          <DockIcon name={glyph} size={16} color={theme.colors.textMuted} dot={theme.colors.primary} cut={theme.colors.surfaceElevated} active={false} />
        )}
        <Text style={[styles.label, { color: theme.colors.textMuted }]} numberOfLines={1}>
          {label}
        </Text>
      </View>
    </View>
  );
}

/** Три числа на лицевой части — крупно, display-гарнитурой, с "набеганием" от нуля; пока эко-данные не пришли, держим место "—". */
export function PassStats({ eco }: { eco: EcoSummary | null }) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <View style={styles.row}>
      <Stat value={eco ? eco.totalPoints : null} decimals={0} label={t("profile.statPoints")} color={theme.colors.primary} glyph="points" />
      <Stat value={eco ? eco.totalWeightSavedKg : null} decimals={1} label={t("profile.statKg")} color={theme.colors.text} glyph="eco" />
      <Stat value={eco ? eco.ordersCompleted : null} decimals={0} label={t("profile.statOrders")} color={theme.colors.text} glyph="orders" />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 16 },
  cell: { flex: 1, minWidth: 0, alignItems: "flex-start" },
  value: { fontSize: 30, lineHeight: 36, letterSpacing: -0.6, fontVariant: ["tabular-nums"] },
  labelRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 },
  spark: { width: 16, height: 16, borderRadius: 8, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  sparkCore: { width: 6, height: 6, borderRadius: 3 },
  label: { fontSize: 13, lineHeight: 18, flexShrink: 1 },
});
