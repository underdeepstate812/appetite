"""Помощники для сценариев кабинета: окно самовывоза в форме оффера.
Блок «Самовывоз» — день плиткой (#pickup-day) и два поля времени (#pickup-start, #pickup-end); конец «не позже начала» — следующие сутки.
Даты и время — как в браузере (локальные)."""
from datetime import datetime, timedelta

def day_of(page) -> datetime:
    """Выбранный день плиткой («ГГГГ-ММ-ДД» из value отмеченного радио)."""
    return datetime.strptime(page.locator("#pickup-day input:checked").get_attribute("value"), "%Y-%m-%d")

def read_window(page):
    """(начало, конец) окна как naive datetime по состоянию формы."""
    day = day_of(page)
    s = page.locator("#pickup-start").input_value(); e = page.locator("#pickup-end").input_value()
    start = day.replace(hour=int(s[:2]), minute=int(s[3:5]))
    end = day.replace(hour=int(e[:2]), minute=int(e[3:5]))
    if e <= s: end += timedelta(days=1)
    return start, end

def set_window(page, start: datetime, end: datetime):
    """Выставляет окно: день плиткой по дате начала, затем время начала и конца. Конец на следующие сутки задаётся временем «до» меньше «с»."""
    page.locator(f"label[for='pickup-day-{start:%Y-%m-%d}']").click()
    page.fill("#pickup-start", start.strftime("%H:%M")); page.fill("#pickup-end", end.strftime("%H:%M"))
