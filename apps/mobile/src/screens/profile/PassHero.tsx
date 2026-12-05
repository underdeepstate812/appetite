import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Easing, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import * as ImagePicker from "expo-image-picker";
import Camera from "lucide-react-native/icons/camera";
import { usersApi } from "../../api/users";
import { ApiError, resolveAssetUrl } from "../../api/client";
import { useAuthStore } from "../../store/authStore";
import { useTheme } from "../../theme/ThemeProvider";
import { AppetiteMark } from "../../components/icons/AppetiteMark";

const AVATAR = 72;

/**
 * "сентября 2026" / "September 2026". Месяц берём из полной даты (с днём): без дня русская
 * локаль отдаёт именительный падеж ("сентябрь"), и фраза "С нами с сентябрь 2026" ломается.
 */
function formatMemberSince(iso: string, locale: string): string {
  const date = new Date(iso);
  const tag = locale === "ru" ? "ru-RU" : "en-US";
  try {
    const parts = new Intl.DateTimeFormat(tag, { day: "numeric", month: "long", year: "numeric" }).formatToParts(date);
    const month = parts.find((part) => part.type === "month")?.value;
    const year = parts.find((part) => part.type === "year")?.value;
    if (month && year) return `${month} ${year}`;
  } catch {
    // Intl может быть неполным на старых движках — падаем на обычное форматирование.
  }
  return date.toLocaleDateString(tag, { month: "long", year: "numeric" });
}

interface PassHeroProps {
  levelName?: string;
  /** 0..1 — прогресс до следующего уровня; тонкая линия под цифрами. */
  levelProgress?: number;
  /** Высший уровень: линия полная, подпись для скринридера другая. */
  levelMax?: boolean;
  /** Цифры эко-профиля: стоят на лицевой части под именем. */
  children?: React.ReactNode;
}

/**
 * Лицевая часть пропуска: знак Appetite, круглое фото, имя крупно слева, под ним уровень и «с нами с», ниже цифры и
 * тонкая линия пути до следующего уровня. Фон плоский; лицом служит первая буква имени, обрезанная краем билета. Здесь же —
 * выбор и загрузка аватара (права галереи, квадратный кроп, ошибка, fallback на инициал).
 */
export function PassHero({ levelName, levelProgress = 0, levelMax = false, children }: PassHeroProps) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);

  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Файл аватара мог пропасть/не загрузиться — тогда показываем инициал, а не пустой круг.
  const [loadFailed, setLoadFailed] = useState(false);

  const uri = resolveAssetUrl(user?.avatarUrl);
  const initial = (user?.name ?? "?").trim().charAt(0).toUpperCase();

  useEffect(() => {
    setLoadFailed(false);
  }, [uri]);

  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(progress, { toValue: Math.min(1, Math.max(0, levelProgress)), duration: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [levelProgress, progress]);
  const trackWidth = progress.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] });

  const handlePick = async () => {
    if (uploading) return;
    setError(null);

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError(t("profile.avatarPermissionDenied"));
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    const asset = result.canceled ? null : result.assets[0];
    if (!asset) return;

    setUploading(true);
    try {
      setUser(await usersApi.uploadAvatar(asset.uri, asset.mimeType));
    } catch (pickError) {
      setError(pickError instanceof ApiError ? pickError.message : t("profile.avatarError"));
    } finally {
      setUploading(false);
    }
  };

  const status = error ?? (uploading ? t("profile.avatarUploading") : null);

  return (
    <View style={styles.root}>
      {/* Первая буква имени: огромная, обрезана краем билета, видна только оттенком. */}
      <Text
        style={[theme.fonts.heavy, styles.monogram, { color: `${theme.colors.primary}${theme.mode === "dark" ? "1A" : "12"}` }]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        {...({ "aria-hidden": true } as object)}
      >
        {initial}
      </Text>

      <View style={styles.brand} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" {...({ "aria-hidden": true } as object)}>
        <AppetiteMark size={26} />
        <Text style={[theme.fonts.heavy, styles.brandText, { color: theme.colors.textMuted }]}>Appetite</Text>
      </View>

      <Pressable
        onPress={() => void handlePick()}
        accessibilityRole="button"
        accessibilityLabel={t("profile.changeAvatar")}
        hitSlop={{ right: 14, bottom: 14 }}
        style={({ pressed }) => [styles.avatarWrap, { opacity: pressed ? 0.88 : 1, cursor: "pointer" }]}
      >
        <View style={[styles.avatar, { backgroundColor: theme.colors.primary }]}>
          {uri && !loadFailed ? (
            <Image source={{ uri }} style={styles.avatarImage} onError={() => setLoadFailed(true)} accessibilityIgnoresInvertColors />
          ) : (
            <Text style={[theme.fonts.heavy, styles.initial, { color: theme.colors.onPrimary }]}>{initial}</Text>
          )}
          {uploading ? (
            <View style={styles.overlay}>
              <ActivityIndicator color="#fff" />
            </View>
          ) : null}
        </View>

        <View style={styles.cameraHit} pointerEvents="none">
          <View style={styles.camera}>
            <Camera size={15} color="#0F766E" strokeWidth={2.3} />
          </View>
        </View>
      </Pressable>

      <Text style={[theme.fonts.bold, styles.name, { color: theme.colors.text }]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>
        {user?.name}
      </Text>
      <View style={styles.metaRow}>
        {levelName ? (
          <>
            <Text style={[styles.level, { color: theme.colors.primary }]} numberOfLines={1}>
              {levelName}
            </Text>
            <View style={[styles.dot, { backgroundColor: theme.colors.textMuted }]} />
          </>
        ) : null}
        {user?.createdAt ? (
          <Text style={[styles.since, { color: theme.colors.textMuted }]}>{t("profile.memberSince", { date: formatMemberSince(user.createdAt, i18n.language) })}</Text>
        ) : null}
      </View>

      {status ? <Text style={[styles.status, { color: error ? theme.colors.danger : theme.colors.textMuted }]}>{status}</Text> : null}

      {children ? <View style={styles.stats}>{children}</View> : null}
      {children ? (
        <View
          style={[styles.track, { backgroundColor: `${theme.colors.textMuted}38` }]}
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={levelMax ? t("profile.levelMax") : t("profile.levelProgress", { percent: Math.round(Math.min(1, Math.max(0, levelProgress)) * 100) })}
        >
          <Animated.View style={[styles.trackFill, { width: trackWidth, backgroundColor: theme.colors.primary }]} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: "flex-start", paddingHorizontal: 24, paddingTop: 28, paddingBottom: 28 },
  monogram: { position: "absolute", right: -18, bottom: -62, fontSize: 300, lineHeight: 300 },
  brand: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 20 },
  brandText: { fontSize: 15, lineHeight: 20, letterSpacing: -0.2 },
  avatarWrap: { width: AVATAR, height: AVATAR },
  avatar: { width: AVATAR, height: AVATAR, borderRadius: AVATAR / 2, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  avatarImage: { width: AVATAR, height: AVATAR },
  initial: { fontSize: 30 },
  overlay: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.42)", alignItems: "center", justifyContent: "center" },
  // Камера: белый кружок 30 px, область нажатия 44 px (обёртка прозрачная и выступает за кружок).
  cameraHit: { position: "absolute", right: -14, bottom: -14, width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  camera: { width: 30, height: 30, borderRadius: 15, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center", boxShadow: "0 2px 8px rgba(0,0,0,0.25)" },
  name: { fontSize: 28, lineHeight: 34, letterSpacing: -0.6, marginTop: 20, maxWidth: 300 },
  metaRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8, marginTop: 8 },
  level: { fontSize: 15, lineHeight: 22, fontWeight: "700" },
  dot: { width: 3, height: 3, borderRadius: 1.5, opacity: 0.6 },
  since: { fontSize: 15, lineHeight: 22 },
  status: { fontSize: 13, marginTop: 10 },
  stats: { alignSelf: "stretch", marginTop: 24 },
  track: { alignSelf: "stretch", height: 4, borderRadius: 2, marginTop: 20, overflow: "hidden" },
  trackFill: { height: 4, borderRadius: 2 },
});
