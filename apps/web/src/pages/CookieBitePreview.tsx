import { useState } from "react";
import { CookieBite } from "../components/cookie-bite/CookieBite";
import { StorageSettingsDialog } from "../components/StorageSettingsDialog";
import { usePageTitle } from "../hooks/usePageTitle";

/**
 * Показ компонента «Cookie bite» (только в dev-сборке, на /ui/cookie-bite): баннер сам принимает и отклоняет по очереди,
 * пока вы не нажмёте кнопку; после складывания открывается снова. В продукте он подключается через StorageNotice.
 */
export function CookieBitePreview() {
  usePageTitle("Cookie bite — Appetite");
  const [key, setKey] = useState(0);
  const [settings, setSettings] = useState(false);
  return (
    <div className="app-page" style={{ minHeight: "70vh" }}>
      <h1 className="app-title">Cookie bite</h1>
      <p style={{ color: "var(--color-ink-muted)", maxWidth: 520, lineHeight: 1.6 }}>
        Баннер внизу экрана. «Понятно» съедает печенье тремя укусами, «Не сейчас» сбрасывает его с карточки. Сам баннер здесь
        крутится по кругу; нажмите кнопку — он перестанет и подождёт вас.
      </p>
      <button type="button" className="btn btn-secondary" onClick={() => setKey((value) => value + 1)}>
        Показать с начала
      </button>
      <CookieBite
        key={key}
        autoplay
        loop
        title="Мы храним мало"
        text="Вход, тему и настройки запоминаем только в вашем браузере. Ни рекламы, ни трекеров."
        acceptLabel="Понятно"
        declineLabel="Не сейчас"
        acceptedMessage="Хорошо, больше не спросим"
        declinedMessage="Напомним в другой раз"
        detailsLabel="Настроить"
        onDetails={() => setSettings(true)}
        onResolve={() => undefined}
      />
      {settings ? <StorageSettingsDialog onCancel={() => setSettings(false)} onDone={() => setSettings(false)} /> : null}
    </div>
  );
}
