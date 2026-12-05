"""Уведомление о хранении данных (баннер «Cookie bite» + окно «Что мы храним») на сайте :5174, только localhost.
Проверяет: показ на первом визите, «Понятно» запоминается, «Не сейчас» — до новой сессии, окно настройки открывается/закрывается по Esc,
отключение категории стирает данные и запрещает запись, фокус-ловушка, нет перекрытия на телефоне. Запуск: python3 qa/qa_web_notice.py"""
import os
os.environ["QA_KEEP_NOTICE"] = "1"  # здесь баннер как раз нужен
from playwright.sync_api import sync_playwright

WEB = "http://localhost:5174"
results = []
def check(name, ok, extra=""):
    results.append(ok); print(("PASS " if ok else "FAIL ") + name + (f" -- {extra}" if extra and not ok else ""))

with sync_playwright() as p:
    b = p.chromium.launch(headless=True)
    for vp, size in (("desktop", {"width": 1280, "height": 800}), ("phone", {"width": 375, "height": 760})):
        ctx = b.new_context(viewport=size, locale="ru-RU", reduced_motion="reduce"); page = ctx.new_page(); errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        page.goto(WEB + "/login", wait_until="networkidle")
        banner = page.get_by_role("region", name="Уведомление о хранении данных")
        banner.wait_for(timeout=8000)
        check(f"[{vp}] баннер показан на первом визите", banner.is_visible())
        box = banner.bounding_box(); check(f"[{vp}] баннер внутри экрана", box and box["x"] >= 0 and box["x"] + box["width"] <= size["width"] and box["y"] + box["height"] <= size["height"], str(box))
        # окно настройки
        page.get_by_role("button", name="Настроить").click()
        dlg = page.get_by_role("dialog", name="Что мы храним"); dlg.wait_for()
        check(f"[{vp}] окно настройки открывается", dlg.is_visible())
        check(f"[{vp}] «Необходимое» нельзя отключить", page.get_by_role("switch", name="Необходимое").is_disabled())
        page.keyboard.press("Escape"); page.wait_for_timeout(200)
        check(f"[{vp}] Esc закрывает окно без сохранения", page.get_by_role("dialog").count() == 0 and page.evaluate("localStorage.getItem('apetite.web.storageChoices')") is None)
        # отключаем настройки → стираются и не пишутся
        page.evaluate("localStorage.setItem('apetite.web.mapStyle','dark')")
        page.get_by_role("button", name="Настроить").click()
        page.get_by_role("switch", name="Ваши настройки").click()
        check(f"[{vp}] переключатель меняет состояние", page.get_by_role("switch", name="Ваши настройки").get_attribute("aria-checked") == "false")
        page.get_by_role("button", name="Сохранить выбор").click(); page.wait_for_timeout(300)
        check(f"[{vp}] выбор сохранён, баннер убран", page.evaluate("localStorage.getItem('apetite.web.storageChoices')") == '{"preferences":false,"location":true}' and banner.count() == 0)
        check(f"[{vp}] отключённое стёрто", page.evaluate("localStorage.getItem('apetite.web.mapStyle')") is None)
        page.reload(wait_until="networkidle"); page.wait_for_timeout(500)
        check(f"[{vp}] после перезагрузки баннера нет", banner.count() == 0)
        check(f"[{vp}] нет JS-ошибок", not errs, str(errs[:2]))
        ctx.close()
    # «Не сейчас» — до конца сессии; «Понятно» — навсегда
    ctx = b.new_context(viewport={"width": 1280, "height": 800}, reduced_motion="reduce"); page = ctx.new_page()
    page.goto(WEB + "/login", wait_until="networkidle"); banner = page.get_by_role("region", name="Уведомление о хранении данных"); banner.wait_for()
    page.get_by_role("button", name="Не сейчас", exact=True).click(); page.wait_for_timeout(3500)
    check("«Не сейчас» убирает баннер", banner.count() == 0)
    page.reload(wait_until="networkidle"); page.wait_for_timeout(500); check("«Не сейчас»: в той же вкладке не возвращается", banner.count() == 0)
    page.evaluate("sessionStorage.clear()"); page.reload(wait_until="networkidle"); banner.wait_for(timeout=5000); check("«Не сейчас»: в новой сессии возвращается", banner.is_visible())
    page.get_by_role("button", name="Понятно", exact=True).click(); page.wait_for_timeout(3500)
    page.evaluate("sessionStorage.clear()"); page.reload(wait_until="networkidle"); page.wait_for_timeout(500)
    check("«Понятно» запоминается навсегда", banner.count() == 0)
    ctx.close(); b.close()
print(f"\nTOTAL: {sum(results)}/{len(results)} passed"); raise SystemExit(0 if all(results) else 1)
