const ACK_KEY = "apetite.web.storageNotice";
const SNOOZE_KEY = "apetite.web.storageNoticeSnoozed";

/**
 * Уведомление «мы храним мало»: «Понятно» убирает его навсегда (localStorage), «Не сейчас» — до следующего визита
 * (sessionStorage). Если хранилище недоступно, уведомление показывается каждый раз — безопасный отказ, а не молчание.
 */
export function shouldShowStorageNotice(): boolean {
  try {
    if (localStorage.getItem(ACK_KEY) === "ack") return false;
  } catch {
    /* хранилище недоступно — покажем */
  }
  try {
    if (sessionStorage.getItem(SNOOZE_KEY) === "1") return false;
  } catch {
    /* тоже покажем */
  }
  return true;
}

export function acknowledgeStorageNotice() {
  try {
    localStorage.setItem(ACK_KEY, "ack");
  } catch {
    /* не критично */
  }
}

export function snoozeStorageNotice() {
  try {
    sessionStorage.setItem(SNOOZE_KEY, "1");
  } catch {
    /* не критично */
  }
}

/** Категории необязательного хранения. «Необходимое» (вход, согласие на 1 клик) отключить нельзя — без него сайт не работает. */
export type StorageCategory = "preferences" | "location";
export type StorageChoices = Record<StorageCategory, boolean>;

const CHOICES_KEY = "apetite.web.storageChoices";

/** Что лежит в браузере по категориям — показывается в окне настройки и удаляется при отключении. */
export const STORAGE_KEYS: Record<StorageCategory, { local: string[]; session: string[] }> = {
  preferences: {
    local: ["apetite.web.theme", "apetite.web.mapStyle", "apetite.web.paymentMethod", "apetite.web.feedDrift", "apetite.web.geoPrompt"],
    session: [],
  },
  location: { local: [], session: ["apetite.web.geo"] },
};

/** До явного выбора всё разрешено, как и было: сайт ничего не отправляет наружу, а запоминание — удобство. */
export function readStorageChoices(): StorageChoices {
  try {
    const raw = JSON.parse(localStorage.getItem(CHOICES_KEY) ?? "null");
    return { preferences: raw?.preferences !== false, location: raw?.location !== false };
  } catch {
    return { preferences: true, location: true };
  }
}

export function isStorageAllowed(category: StorageCategory): boolean {
  return readStorageChoices()[category];
}

/** Сохраняет выбор и сразу стирает уже накопленное в отключённых категориях. */
export function saveStorageChoices(choices: StorageChoices) {
  try {
    localStorage.setItem(CHOICES_KEY, JSON.stringify(choices));
  } catch {
    /* выбор живёт до перезагрузки */
  }
  for (const category of Object.keys(choices) as StorageCategory[]) {
    if (choices[category]) continue;
    try {
      STORAGE_KEYS[category].local.forEach((key) => localStorage.removeItem(key));
      STORAGE_KEYS[category].session.forEach((key) => sessionStorage.removeItem(key));
    } catch {
      /* нечего чистить */
    }
  }
  acknowledgeStorageNotice();
}
