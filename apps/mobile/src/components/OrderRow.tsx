import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import Receipt from "lucide-react-native/icons/receipt-text";
import CircleCheck from "lucide-react-native/icons/circle-check";
import CircleX from "lucide-react-native/icons/circle-x";
import Hourglass from "lucide-react-native/icons/hourglass";
import type { Order, OrderStatus } from "@apetite/shared";
import { useTheme } from "../theme/ThemeProvider";

const STATUS_COLOR: Record<OrderStatus, "primary" | "success" | "textMuted" | "warning"> = {
  CONFIRMED: "primary",
  COMPLETED: "success",
  CANCELLED: "textMuted",
  EXPIRED: "warning",
};

const STATUS_ICON: Record<OrderStatus, typeof Receipt> = {
  CONFIRMED: Receipt,
  COMPLETED: CircleCheck,
  CANCELLED: CircleX,
  EXPIRED: Hourglass,
};

interface OrderRowProps {
  order: Order;
  /** Название оффера и заведение; пока подгружаются — undefined, строка рисует заглушку, а не прыгает. */
  title?: string;
  venue?: string;
  loading: boolean;
  onPress: (orderId: string) => void;
}

/** Строка списка заказов: ЧТО заказано и ГДЕ — вверху, затем статус и дата. Сумма справа, как на чеке. */
export const OrderRow = React.memo(function OrderRow({ order, title, venue, loading, onPress }: OrderRowProps) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const tone = theme.colors[STATUS_COLOR[order.status]];
  const Icon = STATUS_ICON[order.status];
  const active = order.status === "CONFIRMED";
  const dark = theme.mode === "dark";
  // Отменённый заказ — тише остальных: он уже ничего не требует.
  const faded = order.status === "CANCELLED";
  const date = new Date(order.createdAt).toLocaleString(i18n.language === "en" ? "en-GB" : "ru-RU", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
  const heading = title ?? t("orders.untitled");
  // Выдан, но покупатель ещё не ответил — напоминаем в списке, чтобы не потерять.
  const needsReceipt = order.status === "COMPLETED" && !order.receiptConfirmedAt && !order.receiptDisputedAt;
  const label = [heading, venue, `${(order.totalPrice / 100).toFixed(0)} ₽`, t(`orders.status.${order.status}`), needsReceipt ? t("receipt.rowHint") : null, date].filter(Boolean).join(", ");

  return (
    <Pressable
      onPress={() => onPress(order.id)}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.row,
        active
          ? {
              // Заказ, который ждёт выдачи, — единственный «приподнятый» на экране: белая плита без рамки, тень в тон статуса.
              backgroundColor: theme.colors.surfaceElevated,
              borderRadius: theme.radii.xl,
              marginBottom: theme.spacing.md,
              boxShadow: dark ? "0 10px 28px rgba(0,0,0,0.5)" : `0 10px 28px ${tone}22`,
            }
          : {
              // История лежит прямо на фоне: строка и тонкая линия, как строка чека.
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: theme.colors.border,
            },
        { opacity: pressed ? 0.85 : 1, cursor: "pointer" },
      ]}
    >
      <View style={styles.top}>
        <View style={styles.titles}>
          {title || !loading ? (
            <Text
              style={[theme.typography.bodyBold, styles.title, { color: faded ? theme.colors.textMuted : theme.colors.text }]}
              numberOfLines={2}
            >
              {heading}
            </Text>
          ) : (
            <View style={[styles.skeleton, { backgroundColor: theme.colors.border, width: "62%" }]} />
          )}
          {venue ? (
            <Text style={[styles.venue, { color: theme.colors.textMuted }]} numberOfLines={1}>
              {venue}
            </Text>
          ) : loading ? (
            <View style={[styles.skeleton, { backgroundColor: theme.colors.border, width: "38%", marginTop: 8 }]} />
          ) : null}
        </View>
        <Text style={[theme.fonts.heavy, styles.amount, { color: faded ? theme.colors.textMuted : theme.colors.text }]}>
          {(order.totalPrice / 100).toFixed(0)} ₽
          {order.quantity > 1 ? <Text style={[styles.qty, { color: theme.colors.textMuted }]}>{` x${order.quantity}`}</Text> : null}
        </Text>
      </View>
      <View style={styles.meta}>
        <View style={styles.status}>
          <Icon size={16} color={tone} strokeWidth={2.2} />
          <Text style={[styles.statusText, { color: tone }]} numberOfLines={1}>
            {t(`orders.status.${order.status}`)}
          </Text>
        </View>
        <Text style={[styles.date, { color: theme.colors.textMuted }]}>{date}</Text>
      </View>
      {needsReceipt ? <Text style={[styles.receipt, { color: theme.colors.ember }]}>{t("receipt.rowHint")}</Text> : null}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: { paddingVertical: 16, paddingHorizontal: 16, gap: 12 },
  top: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 16 },
  titles: { flex: 1, minWidth: 0 },
  title: { fontSize: 16, lineHeight: 22 },
  venue: { fontSize: 14, lineHeight: 20, marginTop: 2 },
  amount: { fontSize: 18, lineHeight: 24, letterSpacing: -0.4, textAlign: "right" },
  qty: { fontSize: 13, fontWeight: "600" },
  meta: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", columnGap: 12, rowGap: 4 },
  status: { flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1 },
  statusText: { fontSize: 14, fontWeight: "700", lineHeight: 20, flexShrink: 1 },
  date: { fontSize: 14, lineHeight: 20 },
  receipt: { fontSize: 14, fontWeight: "700", lineHeight: 20 },
  skeleton: { height: 16, borderRadius: 8, opacity: 0.7 },
});
