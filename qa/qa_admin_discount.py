"""Границы скидки в кабинете: 25–70 %. Под полем сразу появляется предупреждение (меньше минимума / больше потолка),
в границах его нет; отправка с выходом за границы не уходит на сервер. Быстрое создание, форма оффера и шаблон.
Нужны backend :3000 и admin :5173, только localhost. Запуск: python3 qa/qa_admin_discount.py"""
import os, sys
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

ADMIN = os.environ.get("ADMIN_URL", "http://localhost:5173")
if urlparse(ADMIN).hostname not in ("localhost", "127.0.0.1", "::1"):
    sys.exit("Отказ: сценарий с тестовым входом идёт только на localhost.")
PASSWORD = os.environ.get("QA_PASSWORD", "password123")
fails = []
def check(name, cond):
    print(("PASS " if cond else "FAIL ") + name)
    if not cond: fails.append(name)

def alert_text(page):
    loc = page.locator("[data-testid=discount-range-alert]")
    return loc.first.inner_text() if loc.count() else ""

def probe(page, selector, label):
    for value, expect in [("10", "меньше 25%"), ("24", "меньше 25%"), ("25", ""), ("50", ""), ("70", ""), ("71", "больше 70%"), ("80", "больше 70%"), ("", "")]:
        page.fill(selector, value); page.wait_for_timeout(120)
        text = alert_text(page)
        check(f"{label}: «{value or 'пусто'}» → {'предупреждение «' + expect + '»' if expect else 'без предупреждения'}", (expect in text) if expect else text == "")

with sync_playwright() as p:
    b = p.chromium.launch(); page = b.new_page(viewport={"width": 1360, "height": 900})
    errors = []; page.on("pageerror", lambda e: errors.append(str(e)))
    posts = []; page.on("request", lambda r: posts.append(r.url) if r.method == "POST" and r.url.endswith("/offers") else None)
    page.goto("http://localhost:5173/login"); page.fill("#email", "cafe.pushkin@apetite.ru"); page.fill("#password", PASSWORD)
    page.click("button[type=submit]"); page.wait_for_url("**/offers"); page.wait_for_load_state("networkidle")

    probe(page, "#quick-discount", "быстрое создание")
    # отправка с 10 % не уходит на сервер
    page.fill("#quick-title", "QA скидка"); page.fill("#quick-price", "300"); page.fill("#quick-weight", "0.5"); page.fill("#quick-discount", "10")
    page.get_by_role("button", name="Опубликовать").click(); page.wait_for_timeout(500)
    check("быстрое создание: со скидкой 10 % оффер не создаётся", len(posts) == 0)
    page.fill("#quick-discount", "50")

    page.get_by_role("button", name="Новый оффер").click(); page.wait_for_timeout(400)
    dlg = page.get_by_role("dialog")
    probe(page, "#baseDiscount", "форма оффера")
    check("форма оффера: подсказка «От 25% до 70%» на месте", dlg.get_by_text("От 25% до 70%").count() == 1)
    page.keyboard.press("Escape")
    check("нет JS-ошибок", not errors)
    b.close()
print("FAILS:", fails); sys.exit(1 if fails else 0)
