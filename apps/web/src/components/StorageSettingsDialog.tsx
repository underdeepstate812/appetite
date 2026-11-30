import { useEffect, useRef, useState } from "react";
import { Cookie } from "lucide-react";
import { readStorageChoices, saveStorageChoices, type StorageChoices } from "../utils/storageNotice";
import "./storage-settings.css";

interface Props {
  onDone: () => void;
  onCancel: () => void;
}

const ROWS: { id: "necessary" | keyof StorageChoices; title: string; text: string; items: string }[] = [
  { id: "necessary", title: "Необходимое", text: "Без этого вход и заказы не работают. Отключить нельзя.", items: "Данные входа, ваш профиль, согласие на заказ в 1 клик, ответ на это уведомление." },
  { id: "preferences", title: "Ваши настройки", text: "Запоминаем, как вам удобно, чтобы не настраивать заново.", items: "Тема, стиль карты, способ оплаты по умолчанию, пауза ленты, «не показывать подсказку про геолокацию»." },
  { id: "location", title: "Местоположение", text: "Последняя точка, чтобы показать ближайшие предложения без повторного запроса. Живёт до закрытия вкладки.", items: "Широта и долгота, время получения. Никуда не отправляется, кроме запроса ближайших мест." },
];

/** Окно детального выбора: что именно сайт может запоминать в браузере. Реклама и трекеры не используются вовсе. */
export function StorageSettingsDialog({ onDone, onCancel }: Props) {
  const [choices, setChoices] = useState<StorageChoices>(readStorageChoices);
  const dialogRef = useRef<HTMLDivElement>(null);
  const saveRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    saveRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") return onCancel();
      if (event.key !== "Tab") return;
      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>("button:not(:disabled)");
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finish = (next: StorageChoices) => {
    saveStorageChoices(next);
    onDone();
  };

  return (
    <div className="modal-backdrop ss-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onCancel()}>
      <div ref={dialogRef} className="modal card ss-dialog" role="dialog" aria-modal="true" aria-labelledby="ss-title">
        <span className="modal-icon" aria-hidden="true">
          <Cookie size={22} />
        </span>
        <h2 id="ss-title">Что мы храним</h2>
        <p className="modal-offer">Выберите, что можно запоминать в вашем браузере. Рекламы, аналитики и трекеров на сайте нет.</p>
        <ul className="ss-list">
          {ROWS.map((row) => {
            const locked = row.id === "necessary";
            const on = locked || choices[row.id as keyof StorageChoices];
            return (
              <li key={row.id} className="ss-row">
                <div className="ss-copy">
                  <strong id={`ss-${row.id}`}>{row.title}</strong>
                  <span>{row.text}</span>
                  <em>{row.items}</em>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  aria-labelledby={`ss-${row.id}`}
                  disabled={locked}
                  className="ss-switch"
                  onClick={() => setChoices((value) => ({ ...value, [row.id]: !value[row.id as keyof StorageChoices] }))}
                />
              </li>
            );
          })}
        </ul>
        <p className="modal-fineprint">Отключённое сразу удаляется из браузера. Передумать можно: сбросьте данные сайта, и вопрос появится снова.</p>
        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={() => finish({ preferences: false, location: false })}>
            Только необходимое
          </button>
          <button ref={saveRef} type="button" className="btn btn-primary" onClick={() => finish(choices)}>
            Сохранить выбор
          </button>
        </div>
      </div>
    </div>
  );
}
