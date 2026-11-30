import { useState } from "react";
import { CookieBite } from "./cookie-bite/CookieBite";
import { StorageSettingsDialog } from "./StorageSettingsDialog";
import {
  acknowledgeStorageNotice,
  shouldShowStorageNotice,
  snoozeStorageNotice,
} from "../utils/storageNotice";

/**
 * Честное уведомление о хранении данных на сайте: что лежит в браузере и чего нет. «Понятно» запоминается навсегда,
 * «Не сейчас» — до следующего визита. После выбора баннер сворачивается в плашку и исчезает.
 */
export function StorageNotice() {
  const [visible, setVisible] = useState(shouldShowStorageNotice);
  const [settingsOpen, setSettingsOpen] = useState(false);
  if (!visible) return null;
  return (
    <>
      <CookieBite
        detailsLabel="Настроить"
        onDetails={() => setSettingsOpen(true)}
        title="Мы храним мало"
        text="Вход, тему и настройки запоминаем только в вашем браузере. Ни рекламы, ни трекеров."
        acceptLabel="Понятно"
        declineLabel="Не сейчас"
        acceptedMessage="Хорошо, больше не спросим"
        declinedMessage="Напомним в другой раз"
        onResolve={(choice) => {
          if (choice === "accept") acknowledgeStorageNotice();
          else snoozeStorageNotice();
          setVisible(false);
        }}
      />
      {settingsOpen ? (
        <StorageSettingsDialog
          onCancel={() => setSettingsOpen(false)}
          onDone={() => setVisible(false)}
        />
      ) : null}
    </>
  );
}
