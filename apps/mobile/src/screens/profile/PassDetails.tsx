import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import Lock from "lucide-react-native/icons/lock";
import Pencil from "lucide-react-native/icons/pencil";
import { usersApi } from "../../api/users";
import { ApiError } from "../../api/client";
import { useTheme } from "../../theme/ThemeProvider";
import { useAuthStore } from "../../store/authStore";
import { Button } from "../../components/Button";
import { TextField } from "../../components/TextField";
import { isValidEmail } from "../../utils/validation";

const MIN_NAME_LENGTH = 2;

/**
 * Корешок пропуска с контактами: просмотр или редактирование на месте. Телефон в форму
 * не входит совсем — он обязателен для входа и заказов, backend его не принимает.
 */
export function PassDetails() {
  const { t } = useTranslation();
  const theme = useTheme();
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const nameError = touched && name.trim().length < MIN_NAME_LENGTH ? t("profile.nameTooShort") : undefined;
  const emailError = touched && !isValidEmail(email) ? t("profile.emailInvalid") : undefined;

  const startEditing = () => {
    setName(user?.name ?? "");
    setEmail(user?.email ?? "");
    setTouched(false);
    setSaveError(null);
    setEditing(true);
  };

  const cancelEditing = () => {
    setEditing(false);
    setSaveError(null);
  };

  const handleSave = async () => {
    setTouched(true);
    if (name.trim().length < MIN_NAME_LENGTH || !isValidEmail(email)) return;

    // Шлём только изменённое.
    const changes: { name?: string; email?: string } = {};
    if (name.trim() !== user?.name) changes.name = name.trim();
    if (email.trim() !== user?.email) changes.email = email.trim();
    if (Object.keys(changes).length === 0) {
      setEditing(false);
      return;
    }

    setSaving(true);
    setSaveError(null);
    try {
      setUser(await usersApi.updateProfile(changes));
      setEditing(false);
    } catch (error) {
      setSaveError(error instanceof ApiError ? error.message : t("profile.saveError"));
    } finally {
      setSaving(false);
    }
  };

  const phone = (
    <View style={[styles.field, !editing && styles.fieldLast, { borderTopColor: theme.colors.border, borderBottomColor: theme.colors.border }]}>
      <Text style={[styles.label, { color: theme.colors.textMuted }]}>{t("profile.phoneLabel")}</Text>
      <View style={styles.valueRow}>
        <Text style={[styles.valueInline, { color: editing || !user?.phone ? theme.colors.textMuted : theme.colors.text }]}>{user?.phone ?? t("profile.phoneEmpty")}</Text>
        {/* Замок с подписью: ясно, почему поле не редактируется (номер — часть входа), а не «сломано». Нет номера — нечего «привязывать». */}
        {user?.phone ? (
          <View style={styles.lock}>
            <Lock size={12} color={theme.colors.textMuted} strokeWidth={2.4} />
            <Text style={[styles.lockText, { color: theme.colors.textMuted }]}>{t("profile.phoneKept")}</Text>
          </View>
        ) : null}
      </View>
      {editing ? (
        <Text style={[theme.typography.caption, styles.hint, { color: theme.colors.textMuted }]}>{t("profile.phoneLocked")}</Text>
      ) : null}
    </View>
  );

  return (
    <View>
      <View style={styles.header}>
        <Text style={[styles.overline, { color: theme.colors.textMuted }]}>{t("profile.editTitle")}</Text>
        {editing ? null : (
          <Pressable
            onPress={startEditing}
            accessibilityRole="button"
            accessibilityLabel={t("profile.edit")}
            style={({ pressed }) => [styles.editLink, { opacity: pressed ? 0.6 : 1, cursor: "pointer" }]}
          >
            <Pencil size={16} color={theme.colors.primary} strokeWidth={2} />
            <Text style={[styles.editText, { color: theme.colors.primary }]}>{t("profile.edit")}</Text>
          </Pressable>
        )}
      </View>

      {editing ? (
        <View>
          <TextField
            label={t("profile.nameLabel")}
            value={name}
            onChangeText={setName}
            autoCapitalize="words"
            autoComplete="name"
            error={nameError}
          />
          <TextField
            label={t("profile.emailLabel")}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            error={emailError}
          />
          {phone}

          {saveError ? (
            <Text style={[theme.typography.caption, { color: theme.colors.danger, marginBottom: theme.spacing.sm }]}>{saveError}</Text>
          ) : null}

          <View style={styles.actions}>
            <View style={{ flex: 1 }}>
              <Button title={t("profile.cancel")} variant="secondary" onPress={cancelEditing} disabled={saving} haptic="none" />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                title={saving ? t("profile.saving") : t("profile.save")}
                onPress={() => void handleSave()}
                loading={saving}
                haptic="success"
              />
            </View>
          </View>
        </View>
      ) : (
        <View>
          <View style={[styles.field, { borderTopColor: theme.colors.border }]}>
            <Text style={[styles.label, { color: theme.colors.textMuted }]}>{t("profile.emailLabel")}</Text>
            <Text style={[styles.value, { color: theme.colors.text }]} numberOfLines={1}>
              {user?.email}
            </Text>
          </View>
          {phone}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: 12, minHeight: 44 },
  overline: { fontSize: 15, fontWeight: "600" },
  editLink: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, marginRight: -8, paddingHorizontal: 8 },
  editText: { fontSize: 15, fontWeight: "600" },
  // Список: подпись слева (88 px), значение справа, тонкие линии между строками.
  field: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: 12, paddingVertical: 14, borderTopWidth: StyleSheet.hairlineWidth },
  fieldLast: { borderBottomWidth: StyleSheet.hairlineWidth },
  label: { width: 88, fontSize: 14, lineHeight: 22 },
  valueRow: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8 },
  value: { flex: 1, minWidth: 0, fontSize: 17, lineHeight: 24, fontWeight: "600" },
  valueInline: { flexShrink: 0, fontSize: 17, lineHeight: 24, fontWeight: "600" },
  lock: { flexDirection: "row", alignItems: "center", gap: 4 },
  lockText: { fontSize: 12.5, fontWeight: "600" },
  hint: { width: "100%", paddingLeft: 100, marginTop: 4 },
  actions: { flexDirection: "row", gap: 12, marginTop: 4 },
});
