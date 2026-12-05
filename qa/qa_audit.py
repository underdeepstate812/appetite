"""Исследовательский аудит трёх приложений (сайт :5174, кабинет :5173, мобильная веб-версия :8081) на РЕАЛЬНОМ backend (только localhost).
Не «зелёный/красный»: собирает находки в JSON и скриншоты — доступность (axe-core WCAG 2.1 AA, светлая и тёмная тема), консольные ошибки, упавшие запросы,
горизонтальная прокрутка, мелкие зоны нажатия (< 44 px на телефоне), мелкий текст (< 12 px), картинки без alt, заголовки h1, <title>, lang.
Запуск: python3 qa/qa_audit.py [папка_вывода]   (по умолчанию /tmp/qa-audit)"""
import qa_consent  # noqa: F401  (баннер о хранении данных не должен мешать кликам)
import json, os, re, sys, urllib.request
from collections import defaultdict
from urllib.parse import urlparse
from axe_playwright_python.sync_playwright import Axe
from playwright.sync_api import sync_playwright

OUT = sys.argv[1] if len(sys.argv) > 1 else "/tmp/qa-audit"; os.makedirs(OUT, exist_ok=True)
API = "http://localhost:3000/api/v1"; WEB = "http://localhost:5174"; ADM = "http://localhost:5173"; MOB = "http://localhost:8081"
for u in (API, WEB, ADM, MOB):
    if urlparse(u).hostname not in ("localhost", "127.0.0.1"): sys.exit("Только localhost")
PASSWORD = "password123"  # демо-аккаунты из prisma/seed.ts
TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]
axe = Axe(); findings = []; shots = 0

def api(method, path, body=None, token=None):
    req = urllib.request.Request(API + path, method=method, data=json.dumps(body).encode() if body is not None else None, headers={"Content-Type": "application/json", **({"Authorization": "Bearer " + token} if token else {})})
    with urllib.request.urlopen(req, timeout=20) as r: return json.loads(r.read().decode() or "null")
user = api("POST", "/auth/login", {"identifier": "user@apetite.ru", "password": PASSWORD}); owner = api("POST", "/auth/login", {"identifier": "cafe.pushkin@apetite.ru", "password": PASSWORD})
nearby = api("GET", "/offers/nearby?lat=59.93&lng=30.33&radiusKm=60"); offer_id = next(o["id"] for o in nearby if o["quantityLeft"] > 0)
done_order = next(o["id"] for o in api("GET", "/orders", None, user["accessToken"]) if o["status"] == "COMPLETED")

JS_CHECKS = """() => {
  const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && e.closest('[aria-hidden=true]') === null; };
  const inter = [...document.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=tab], [role=link], [role=menuitem], [role=radio], [role=checkbox]')].filter(vis);
  const small = inter.map(e => { const r = e.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), t: (e.getAttribute('aria-label') || e.innerText || e.getAttribute('placeholder') || e.tagName).trim().slice(0, 40), tag: e.tagName.toLowerCase() }; }).filter(x => x.w < 44 || x.h < 44);
  const tiny = []; const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) { const n = walker.currentNode; if (!n.textContent.trim()) continue; const el = n.parentElement; if (!el || !vis(el)) continue; const fs = parseFloat(getComputedStyle(el).fontSize); if (fs < 12) tiny.push({ fs, t: n.textContent.trim().slice(0, 40) }); }
  return {
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    small, tiny,
    noAlt: [...document.images].filter(i => !i.hasAttribute('alt')).map(i => (i.currentSrc || i.src).slice(-50)),
    h1: document.querySelectorAll('h1').length, title: document.title, lang: document.documentElement.lang,
    inputsNoLabel: [...document.querySelectorAll('input:not([type=hidden]), select, textarea')].filter(vis).filter(i => !i.labels?.length && !i.getAttribute('aria-label') && !i.getAttribute('aria-labelledby') && !i.getAttribute('title')).map(i => (i.id || i.name || i.type)).slice(0, 5),
  };
}"""

def audit(page, app, name, vp, theme, errs, bad, shot=True):
    global shots
    label = f"{app} {name} [{vp}/{theme}]"
    page.wait_for_timeout(900)
    r = axe.run(page, options={"runOnly": {"type": "tag", "values": TAGS}}).response["violations"]
    info = page.evaluate(JS_CHECKS)
    f = {"where": label, "app": app, "page": name, "vp": vp, "theme": theme,
         "axe": [{"id": v["id"], "impact": v["impact"], "help": v["help"], "nodes": len(v["nodes"]), "sample": (v["nodes"][0]["target"][0] if v["nodes"] and v["nodes"][0]["target"] else ""), "why": (v["nodes"][0].get("failureSummary") or "")[:160].replace("\n", " ") if v["nodes"] else ""} for v in r],
         "overflow": info["overflow"], "small_targets": info["small"] if vp == "phone" else [], "tiny_text": info["tiny"][:6], "no_alt": info["noAlt"][:4], "h1": info["h1"], "title": info["title"], "lang": info["lang"], "inputs_no_label": info["inputsNoLabel"],
         "console_errors": list(dict.fromkeys(errs))[:5], "failed_requests": list(dict.fromkeys(bad))[:5]}
    findings.append(f); errs.clear(); bad.clear()
    if shot:
        shots += 1; page.screenshot(path=f"{OUT}/{shots:03d}_{app}_{name.strip('/').replace('/', '_') or 'root'}_{vp}_{theme}.png")
    print(f"{label}: axe={len(r)} overflow={info['overflow']} small={len(info['small']) if vp == 'phone' else '-'} tiny={len(info['tiny'])} h1={info['h1']}")

def watch(page):
    errs, bad = [], []
    page.on("pageerror", lambda e: errs.append("pageerror: " + str(e)[:160]))
    page.on("console", lambda m: errs.append(m.text[:160]) if m.type == "error" and not re.search(r"Failed to load resource|tile|vibrate|collapsable|transform-origin|non-boolean|Invalid DOM", m.text) else None)
    page.on("requestfailed", lambda r: bad.append(r.url[:90]) if not re.search(r"tile|openstreetmap|yandex|googleapis|gstatic|unsplash", r.url) else None)
    page.on("response", lambda r: bad.append(f"{r.status} {r.url[:80]}") if r.status >= 400 and not re.search(r"tile|openstreetmap|favicon|unsplash", r.url) else None)
    return errs, bad

VPS = {"phone": {"width": 390, "height": 844}, "desktop": {"width": 1280, "height": 900}}
with sync_playwright() as p:
    b = p.chromium.launch(headless=True)

    # ---------- САЙТ ----------
    for theme in ("light", "dark"):
        for vp, size in VPS.items():
            ctx = b.new_context(viewport=size, locale="ru-RU", color_scheme=theme, geolocation={"latitude": 59.9311, "longitude": 30.3609}, permissions=["geolocation"]); page = ctx.new_page(); errs, bad = watch(page)
            page.goto(WEB + "/login"); page.evaluate("t => localStorage.setItem('apetite.web.theme', t)", theme)
            for path in ["/", "/home", "/login", "/register", "/for-business", "/legal/oferta", "/no-such-page"]:
                page.goto(WEB + path, wait_until="networkidle"); audit(page, "web", path, vp, theme, errs, bad)
            page.goto(WEB + "/login"); page.evaluate("([a,r,u]) => { localStorage.setItem('apetite.web.accessToken', a); localStorage.setItem('apetite.web.refreshToken', r); localStorage.setItem('apetite.web.user', JSON.stringify(u)); }", [user["accessToken"], user["refreshToken"], user["user"]])
            for path in ["/profile", "/orders", f"/orders/{done_order}", f"/checkout/{offer_id}"]:
                page.goto(WEB + path, wait_until="networkidle"); audit(page, "web", re.sub(r"[0-9a-f-]{36}", ":id", path), vp, theme, errs, bad)
            ctx.close()

    # ---------- КАБИНЕТ ----------
    for vp, size in (("phone", {"width": 375, "height": 800}), ("desktop", {"width": 1360, "height": 1000})):
        ctx = b.new_context(viewport=size, locale="ru-RU", timezone_id="Europe/Moscow"); page = ctx.new_page(); errs, bad = watch(page)
        page.goto(ADM + "/login", wait_until="networkidle"); audit(page, "admin", "/login", vp, "light", errs, bad)
        page.evaluate("([a,r]) => { localStorage.setItem('apetite.admin.accessToken', a); localStorage.setItem('apetite.admin.refreshToken', r); }", [owner["accessToken"], owner["refreshToken"]])
        for path in ["/offers", "/orders", "/analytics"]:
            page.goto(ADM + path, wait_until="networkidle"); page.wait_for_timeout(1200); audit(page, "admin", path, vp, "light", errs, bad)
        page.goto(ADM + "/offers", wait_until="networkidle"); page.get_by_role("button", name="+ Новый оффер").click(); page.wait_for_timeout(500); audit(page, "admin", "/offers[модалка «Новый оффер»]", vp, "light", errs, bad)
        page.keyboard.press("Escape"); page.get_by_role("button", name="Указать часы работы").click() if page.get_by_role("button", name="Указать часы работы").count() else page.get_by_test_id("working-hours-card").get_by_role("button", name="Изменить").click(); page.wait_for_timeout(400); audit(page, "admin", "/offers[модалка «Часы работы»]", vp, "light", errs, bad)
        ctx.close()

    # ---------- МОБИЛЬНАЯ ВЕБ-ВЕРСИЯ ----------
    for theme in ("light", "dark"):
        for vp, size in (("phone", {"width": 390, "height": 844}), ("desktop", {"width": 820, "height": 1100})):
            ctx = b.new_context(viewport=size, locale="ru-RU", color_scheme=theme, geolocation={"latitude": 59.9311, "longitude": 30.3609}, permissions=["geolocation"]); page = ctx.new_page(); errs, bad = watch(page)
            page.goto(MOB, wait_until="networkidle"); page.wait_for_timeout(2500); audit(page, "mobile", "welcome", vp, theme, errs, bad)
            page.get_by_role("button", name="Войти", exact=True).click(); page.locator('input[aria-label="Email"]:visible').wait_for(timeout=15000); audit(page, "mobile", "login", vp, theme, errs, bad)
            page.locator('input[aria-label="Email"]:visible').fill("user@apetite.ru"); page.locator('input[aria-label="Пароль"]:visible').fill(PASSWORD); page.get_by_role("button", name="Войти", exact=True).click(); page.wait_for_timeout(3500)
            tabs = page.get_by_role("tab")
            names = [tabs.nth(i).get_attribute("aria-label") or tabs.nth(i).inner_text() for i in range(tabs.count())]
            for i, tab_name in enumerate(names):
                tabs.nth(i).click(); page.wait_for_timeout(1800); audit(page, "mobile", f"tab:{tab_name.strip()}", vp, theme, errs, bad)
            ctx.close()
    b.close()

json.dump(findings, open(f"{OUT}/findings.json", "w"), ensure_ascii=False, indent=1)
print(f"\nГотово: {len(findings)} экранов, находки → {OUT}/findings.json, скриншоты → {OUT}/")
