"""QA блока «Самовывоз» в кабинете бизнеса на замоканном API: сеть и пароли не нужны.

Блок заменил два поля datetime-local: день плиткой («Сегодня», «Завтра»), время «с — до» двумя полями и линейка суток с двумя ручками.
Проверяем: структуру и доступные имена; ручки линейки (перетаскивание, шаг 15 минут, нельзя перекрестить, ночное окно закрыто);
живые подсказки (длиннее 12 часов, после закрытия, уже закончилось); часы работы на линейке; ровно то, что уходит на сервер
(окно завтра, окно через полночь); повтор по дням недели; правку оффера; отсутствие горизонтального переполнения
во всех модалках кабинета на 320, 360 и 390 px.

Время в браузере зафиксировано (понедельник 7 декабря 2026, 14:07 по Москве), поэтому форма предлагает окно 14:00–16:00.
Скриншоты пишутся, если задан QA_OUT.
"""
import json, os, re, sys
from datetime import datetime, timedelta, timezone
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from qa_pickup import read_window

BASE = "http://localhost:5173"
MSK = timezone(timedelta(hours=3))
NOW = datetime(2026, 12, 7, 14, 7, tzinfo=MSK)
OUT = os.environ.get("QA_OUT")
D = {"width": 1414, "height": 900}
HOURS = {str(d): {"open": "08:00", "close": "22:00"} for d in range(1, 8)}
iso = lambda dt: dt.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")
results = []


def check(name, cond, detail=""):
    results.append(bool(cond))
    print(("[PASS] " if cond else "[FAIL] ") + name + (f"  -- {detail}" if detail and not cond else ""))


def make_state(hours, role="BUSINESS"):
    offer = lambda i, title, start, end, status="ACTIVE": {
        "id": f"o{i}", "businessId": "biz-1", "title": title, "description": None, "category": "FOOD", "originalPrice": 60000, "discountedPrice": 30000,
        "discountPercent": 50, "baseDiscountPercent": 50, "discountMode": "DYNAMIC", "imageUrl": None, "quantityTotal": 10, "quantityLeft": 6, "weightKg": 0.5,
        "pickupStart": iso(start), "pickupEnd": iso(end), "status": status, "createdAt": iso(NOW - timedelta(hours=3)), "updatedAt": iso(NOW)}
    schedule = {"id": "s1", "businessId": "biz-1", "title": "Круассаны", "description": None, "category": "FOOD", "originalPrice": 30000, "baseDiscountPercent": 50,
                "discountMode": "FIXED", "imageUrl": None, "quantityTotal": 5, "weightKg": 0.3, "ingredients": "Мука, масло", "allergens": ["gluten"], "allergensDeclared": True,
                "bestBeforeHoursAfterEnd": 6, "daysOfWeek": [1, 2, 3, 4, 5, 6, 7], "pickupStartTime": "18:00", "pickupEndTime": "21:00", "publishLeadMinutes": 180,
                "timezone": "Europe/Moscow", "startsOn": None, "endsOn": None, "skipDates": [], "isActive": True, "createdAt": iso(NOW - timedelta(days=2)), "updatedAt": iso(NOW)}
    return {
        "user": {"id": "ub", "email": "biz@example.test", "name": "Владелец", "role": role, "notifyRadiusKm": 5, "createdAt": iso(NOW - timedelta(days=30)), "updatedAt": iso(NOW)},
        "business": {"id": "biz-1", "ownerUserId": "ub", "name": "Кафе Пушкинъ", "description": None, "category": "FOOD", "address": "Невский 1", "lat": 59.9, "lng": 30.3,
                     "status": "ACTIVE", "commissionPercent": 25, "logoUrl": None, "timezone": "Europe/Moscow", "workingHours": hours, "createdAt": iso(NOW - timedelta(days=30)), "updatedAt": iso(NOW)},
        "offers": [offer(1, "Сет роллов дня", NOW - timedelta(minutes=30), NOW + timedelta(minutes=120)),
                   offer(3, "Старый оффер", NOW - timedelta(days=3), NOW - timedelta(days=3) + timedelta(hours=3), "ARCHIVED")],
        "schedules": [schedule], "calls": [], "posts": [], "list_queries": []}


def install(ctx, st):
    def handler(route, request):
        method = request.method
        path = re.sub(r"^https?://[^/]+/api/v1", "", request.url).split("?")[0]
        if method == "OPTIONS":
            return route.fulfill(status=204, headers={"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*"})
        st["calls"].append((method, path))
        def ok(data, status=200): route.fulfill(status=status, content_type="application/json", body=json.dumps(data), headers={"access-control-allow-origin": "*"})
        body = json.loads(request.post_data or "{}") if method in ("POST", "PATCH") else {}
        if method in ("POST", "PATCH"): st["posts"].append((method, path, body))
        if path == "/auth/me": return ok(st["user"])
        if path == "/auth/logout": return ok({"success": True})
        if path == "/businesses/mine": return ok([st["business"]])
        if path == "/businesses/biz-1/stats": return ok({"activeOffersCount": 1, "totalOrders": 0, "confirmedOrders": 0, "completedOrders": 0, "cancelledOrders": 0, "expiredOrders": 0, "revenue": 0, "platformFee": 0, "weightSavedKg": 0})
        if path == "/offers" and method == "GET":
            q = dict(x.split("=", 1) for x in request.url.split("?", 1)[1].split("&")) if "?" in request.url else {}
            size, pg = int(q.get("pageSize", 100)), int(q.get("page", 1)); items = sorted(st["offers"], key=lambda o: o["pickupEnd"], reverse=q.get("order") == "desc")
            st["list_queries"].append(q); return ok({"items": items[(pg - 1) * size: pg * size], "total": len(items), "page": pg, "pageSize": size})
        if path == "/offers" and method == "POST": return ok({"id": "o-new", "businessId": "biz-1", **body, "status": "ACTIVE"}, 201)
        if path == "/offer-schedules" and method == "GET": return ok(st["schedules"])
        if path == "/offer-schedules" and method == "POST": return ok({**st["schedules"][0], "id": "s-new", **{k: v for k, v in body.items() if k != "linkOfferId"}}, 201)
        if path == "/orders": return ok([])
        if path == "/platform/businesses": return ok([])
        if path == "/platform/stats": return ok({"businessesTotal": 0, "businessesActive": 0, "businessesSuspended": 0, "businessesPending": 0, "activeOffersCount": 0, "totalOrders": 0, "confirmedOrders": 0, "completedOrders": 0, "cancelledOrders": 0, "expiredOrders": 0, "gmv": 0, "platformRevenue": 0, "weightSavedKg": 0})
        return ok({"statusCode": 404, "message": f"unmocked {method} {path}"}, 404)
    ctx.route("**/api/v1/**", handler)


def open_page(b, vp, hours=HOURS, role="BUSINESS", path="/offers"):
    ctx = b.new_context(viewport=vp, locale="ru-RU", timezone_id="Europe/Moscow")
    st = make_state(hours, role)
    ctx.add_init_script("localStorage.setItem('apetite.admin.accessToken','fake.a'); localStorage.setItem('apetite.admin.refreshToken','fake.r');")
    install(ctx, st)
    ctx.clock.set_fixed_time(NOW)
    page = ctx.new_page(); errs = []
    page.on("pageerror", lambda e: errs.append(str(e)[:200]))
    page.on("console", lambda m: errs.append(m.text[:160]) if m.type == "error" and not re.search("Failed to load resource|ERR_CONNECTION|404", m.text) else None)
    page.goto(BASE + path, wait_until="networkidle"); page.wait_for_timeout(800)
    return ctx, page, st, errs


def new_offer(page):
    page.get_by_role("button", name=re.compile("Новый оффер")).click()
    page.wait_for_selector("#pickup-day")


def shot(page, name, focus=None):
    """Скриншот после конца анимации модалки; focus — селектор блока, который показать в начале видимой области."""
    if not OUT: return
    page.wait_for_timeout(600)
    if focus: page.evaluate("(sel) => { const e = document.querySelector(sel); if (e) e.scrollIntoView({ block: 'start' }); }", focus)
    page.wait_for_timeout(150); page.screenshot(path=os.path.join(OUT, name))


def food(page):
    page.locator("#offer-ingredients").fill("Мука, вода, соль"); page.locator("#offer-allergens").click()
    page.get_by_role("checkbox", name="Аллергенов нет", exact=True).check(); page.keyboard.press("Escape")


def fill_form(page, title):
    page.fill("#title", title); page.fill("#price", "800"); page.fill("#weight", "0.5"); food(page)


def times(page): return page.locator("#pickup-start").input_value(), page.locator("#pickup-end").input_value()
def caption(page): return page.locator("[data-testid=time-range-caption]").inner_text().strip()
def problem(page):
    loc = page.locator("[data-testid=window-problem]")
    return loc.inner_text().strip() if loc.count() else None


def at_ratio(page, which):
    """Центр ручки относительно рейки: 0 — полночь, 1 — следующая полночь."""
    return page.evaluate("""(which) => { const rail = document.querySelector('.tr-rail').getBoundingClientRect(); const r = document.querySelector('[data-thumb=' + which + ']').getBoundingClientRect(); return (r.left + r.width / 2 - rail.left) / rail.width; }""", which)


def span_edges(page):
    return page.evaluate("""() => { const rail = document.querySelector('.tr-rail').getBoundingClientRect(); const r = document.querySelector('.tr-span').getBoundingClientRect(); return [(r.left - rail.left) / rail.width, (r.right - rail.left) / rail.width]; }""")


def close(a, b, tol=0.012): return abs(a - b) <= tol


def drag(page, which, minute):
    """Тянет ручку мышью на минуту суток."""
    thumb = page.locator(f"[data-thumb={which}]").bounding_box(); rail = page.locator(".tr-rail").bounding_box()
    x0, y = thumb["x"] + thumb["width"] / 2, thumb["y"] + thumb["height"] / 2
    x1 = rail["x"] + rail["width"] * minute / 1440
    page.mouse.move(x0, y); page.mouse.down(); page.mouse.move((x0 + x1) / 2, y, steps=4); page.mouse.move(x1, y, steps=4); page.mouse.up(); page.wait_for_timeout(120)


def click_rail(page, minute):
    rail = page.locator(".tr-rail").bounding_box()
    x, y = rail["x"] + rail["width"] * minute / 1440, rail["y"] + rail["height"] / 2
    page.mouse.move(x, y); page.mouse.down(); page.mouse.up(); page.wait_for_timeout(120)


def submit_form(page, label="Сохранить"):
    page.get_by_role("dialog").get_by_role("button", name=label).click(); page.wait_for_timeout(800)


METRICS = """() => {
  const panel = document.querySelector('[role=dialog]'); const pr = panel.getBoundingClientRect(); const vw = document.documentElement.clientWidth; const out = [];
  for (const e of panel.querySelectorAll('*')) {
    const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const r = e.getBoundingClientRect(); if (r.width === 0 || r.height === 0) continue;
    if (r.right > pr.right + 1 || r.left < pr.left - 1) out.push(e.tagName.toLowerCase() + '.' + String(e.className && e.className.baseVal === undefined ? e.className : '').slice(0, 40) + ' ' + Math.round(r.left) + '..' + Math.round(r.right) + ' в ' + Math.round(pr.left) + '..' + Math.round(pr.right));
  }
  const submit = panel.querySelector('button[type=submit]'); let reach = null;
  if (submit) { submit.scrollIntoView({ block: 'end' }); const s = submit.getBoundingClientRect(); reach = s.top >= 0 && s.bottom <= window.innerHeight + 1; }
  return { page: document.documentElement.scrollWidth - vw, panel: panel.scrollWidth - panel.clientWidth, left: Math.round(pr.left), right: Math.round(pr.right), vw, out: out.slice(0, 5), reach };
}"""


def modal_ok(page, name, tag):
    m = page.evaluate(METRICS)
    fits = m["page"] <= 0 and m["panel"] <= 0 and m["left"] >= 0 and m["right"] <= m["vw"]
    check(f"[{tag}] {name}: нет горизонтального переполнения, всё внутри панели", fits and not m["out"], m)
    if m["reach"] is not None: check(f"[{tag}] {name}: кнопка отправки достижима прокруткой", m["reach"], m)


with sync_playwright() as p:
    b = getattr(p, os.environ.get("QA_BROWSER", "chromium")).launch()

    # ---------- 1. Блок «Самовывоз»: структура, значения по умолчанию, линейка, часы работы ----------
    ctx, page, st, errs = open_page(b, D)
    new_offer(page); dlg = page.get_by_role("dialog")
    dt_ids = page.evaluate("[...document.querySelectorAll('[role=dialog] input[type=datetime-local]')].map(i => i.id)")
    check("[окно] двух datetime-local для самовывоза больше нет (остался только «Годен до»)", dt_ids == ["offer-best-before"] and page.locator("#pickupStart, #pickupEnd").count() == 0, dt_ids)
    tiles = page.locator("#pickup-day input")
    tile_text = page.locator("#pickup-day").inner_text()
    check("[окно] день плиткой: «Сегодня» (7 дек, пн) выбрана, рядом «Завтра» (8 дек, вт)",
          tiles.count() == 2 and page.locator("#pickup-day input:checked").get_attribute("value") == "2026-12-07" and all(s in tile_text for s in ("Сегодня", "7 дек", "Завтра", "8 дек")), tile_text)
    check("[окно] день — radiogroup с именем «День самовывоза»", page.get_by_role("radiogroup", name="День самовывоза").count() == 1)
    check("[окно] по умолчанию окно «ближайший час + 2 часа»: 14:00–16:00", times(page) == ("14:00", "16:00"), times(page))
    check("[окно] у полей времени доступные имена «Начало самовывоза» и «Конец самовывоза»", page.get_by_label("Начало самовывоза").get_attribute("id") == "pickup-start" and page.get_by_label("Конец самовывоза").get_attribute("id") == "pickup-end")
    check("[окно] блок самовывоза — группа «Самовывоз»", dlg.get_by_role("group", name="Самовывоз").count() == 1)
    check("[линейка] ручки стоят на 14:00 и 16:00, подпись «2 ч»", close(at_ratio(page, "start"), 14 / 24) and close(at_ratio(page, "end"), 16 / 24) and caption(page) == "2 ч", (at_ratio(page, "start"), at_ratio(page, "end"), caption(page)))
    s0, s1 = span_edges(page)
    check("[линейка] полоса окна лежит ровно между ручками", close(s0, 14 / 24) and close(s1, 16 / 24), (s0, s1))
    hint = page.locator("[data-testid=window-hint]").inner_text()
    check("[часы] подсказка: «Часы работы в этот день: 08:00–22:00»", re.search(r"Часы работы в этот день:\s*08:00.22:00", hint) is not None, hint)
    bands = page.evaluate("""() => { const rail = document.querySelector('.tr-rail').getBoundingClientRect(); return [...document.querySelectorAll('.tr-band')].map(i => { const r = i.getBoundingClientRect(); return [(r.left - rail.left) / rail.width, (r.right - rail.left) / rail.width]; }); }""")
    check("[часы] часы работы подсвечены на линейке (08–22)", len(bands) == 1 and close(bands[0][0], 8 / 24) and close(bands[0][1], 22 / 24), bands)
    shot(page, "window_desktop.png", ".when")
    page.fill("#pickup-start", "15:00"); page.fill("#pickup-end", "18:30")
    s0, s1 = span_edges(page)
    check("[окно] ввод времени двигает ручки, полосу и подпись («3 ч 30 мин»)", close(at_ratio(page, "start"), 15 / 24) and close(at_ratio(page, "end"), 18.5 / 24) and close(s0, 15 / 24) and close(s1, 18.5 / 24) and caption(page) == "3 ч 30 мин", (at_ratio(page, "start"), caption(page)))
    check("[окно] допустимое окно — без предупреждения", problem(page) is None, problem(page))
    page.locator("#pickup-end").focus(); page.keyboard.type("1745"); page.wait_for_timeout(150)
    check("[окно] набор времени цифрами «1745» не откатывается на полпути (конец 17:45, «2 ч 45 мин»)", page.locator("#pickup-end").input_value() == "17:45" and caption(page) == "2 ч 45 мин", (page.locator("#pickup-end").input_value(), caption(page)))
    # живые подсказки
    page.fill("#pickup-start", "14:00"); page.fill("#pickup-end", "22:30")
    msg = problem(page)
    check("[подсказка] конец после закрытия: сразу под полем «закрывается в 22:00», полоса краснеет", msg is not None and "закрывается в 22:00" in msg and page.locator(".tr-span.is-invalid").count() == 1 and page.locator("[data-testid=window-problem]").get_attribute("role") == "status", msg)
    page.fill("#pickup-start", "08:00"); page.fill("#pickup-end", "21:00")
    check("[подсказка] окно длиннее 12 часов: «не длиннее 12 часов»", (problem(page) or "").find("не длиннее 12 часов") >= 0, problem(page))
    page.fill("#pickup-start", "08:00"); page.fill("#pickup-end", "10:00")
    check("[подсказка] окно, которое уже закончилось (08–10 при «сейчас 14:07»): предупреждение", problem(page) is not None and "закончилось" in problem(page), problem(page))
    page.locator("label[for='pickup-day-2026-12-08']").click(); page.fill("#pickup-start", "15:00"); page.fill("#pickup-end", "17:00")
    check("[подсказка] завтра 15:00–17:00 (конец позже чем через 24 часа): предупреждение про сутки", problem(page) is not None and re.search(r"24|сут", problem(page)) is not None, problem(page))
    page.fill("#pickup-start", "07:00"); page.fill("#pickup-end", "09:00")
    check("[подсказка] до открытия (завтра 07:00): предупреждение про часы работы", problem(page) is not None and "08:00" in problem(page), problem(page))
    # отправка с проблемным окном
    page.fill("#pickup-start", "14:00"); page.fill("#pickup-end", "22:30"); page.locator("label[for='pickup-day-2026-12-07']").click()
    fill_form(page, "Окно после закрытия"); submit_form(page)
    check("[подсказка] форма с концом после закрытия не уходит на сервер, ошибка видна", not any(c[:2] == ("POST", "/offers") for c in st["posts"]) and "закрывается в 22:00" in page.inner_text("body"), st["posts"][-1:])
    check("[окно] нет JS-ошибок", not errs, errs[:3]); ctx.close()

    # ---------- 1б. Подсветка часов работы: ночная смена и круглосуточно ----------
    BANDS = """() => { const rail = document.querySelector('.tr-rail').getBoundingClientRect(); return [...document.querySelectorAll('.tr-band')].map(i => { const r = i.getBoundingClientRect(); return [(r.left - rail.left) / rail.width, (r.right - rail.left) / rail.width]; }); }"""
    night = {str(d): {"open": "18:00", "close": "02:00"} for d in range(1, 8)}
    ctx, page, st, errs = open_page(b, D, hours=night)
    new_offer(page); bands = page.evaluate(BANDS)
    check("[часы] ночная смена 18:00–02:00: на линейке два куска — утренний хвост прошлой ночи (00–02) и вечер (18–24)",
          len(bands) == 2 and close(bands[0][0], 0) and close(bands[0][1], 2 / 24) and close(bands[1][0], 18 / 24) and close(bands[1][1], 1.0), bands)
    check("[часы] подсказка при ночной смене: «18:00–02:00»", re.search(r"18:00.02:00", page.locator("[data-testid=window-hint]").inner_text()) is not None, page.locator("[data-testid=window-hint]").inner_text())
    ctx.close()
    allday = {str(d): {"open": "00:00", "close": "00:00"} for d in range(1, 8)}
    ctx, page, st, errs = open_page(b, D, hours=allday)
    new_offer(page); bands = page.evaluate(BANDS)
    check("[часы] круглосуточно: подсвечена вся линейка, в подсказке «круглосуточно»", len(bands) == 1 and close(bands[0][0], 0) and close(bands[0][1], 1.0) and "круглосуточно" in page.locator("[data-testid=window-hint]").inner_text(), bands)
    ctx.close()
    foreign = make_state(HOURS); foreign["business"]["timezone"] = "Asia/Vladivostok"
    ctx = b.new_context(viewport=D, locale="ru-RU", timezone_id="Europe/Moscow"); install(ctx, foreign)
    ctx.add_init_script("localStorage.setItem('apetite.admin.accessToken','fake.a'); localStorage.setItem('apetite.admin.refreshToken','fake.r');"); ctx.clock.set_fixed_time(NOW)
    page = ctx.new_page(); page.goto(BASE + "/offers", wait_until="networkidle"); page.wait_for_timeout(700); new_offer(page)
    check("[часы] пояс заведения не совпадает с поясом браузера: полосы часов не рисуем (чтобы не соврать), форма при этом работает", page.locator(".tr-band").count() == 0 and page.locator("#pickup-start").count() == 1)
    ctx.close()

    # ---------- 2. Ручки линейки, ночное окно и то, что уходит на сервер (часов работы нет) ----------
    ctx, page, st, errs = open_page(b, D, hours=None)
    new_offer(page)
    check("[часы] без часов работы линейка без подсветки и без строки про часы", page.locator(".tr-band").count() == 0 and "Часы работы в этот день" not in page.locator("[data-testid=window-hint]").inner_text())
    page.fill("#pickup-start", "10:00"); page.fill("#pickup-end", "12:00")
    drag(page, "end", 15 * 60)
    check("[ручки] конец тянется мышью на 15:00; начало на месте", times(page) == ("10:00", "15:00"), times(page))
    drag(page, "end", 15 * 60 + 10)
    check("[ручки] шаг 15 минут: 15:10 → 15:15", page.locator("#pickup-end").input_value() == "15:15", page.locator("#pickup-end").input_value())
    drag(page, "start", 8 * 60)
    check("[ручки] начало тянется на 08:00; конец на месте", times(page) == ("08:00", "15:15"), times(page))
    click_rail(page, 7 * 60 + 5)
    check("[ручки] тап по линейке двигает ближайшую ручку (начало → 07:00)", times(page) == ("07:00", "15:15"), times(page))
    page.fill("#pickup-start", "10:00"); page.fill("#pickup-end", "12:00")
    drag(page, "start", 20 * 60)
    check("[ручки] начало нельзя перетащить за конец: остаётся минимум 15 минут (11:45)", times(page) == ("11:45", "12:00"), times(page))
    page.fill("#pickup-start", "10:00"); page.fill("#pickup-end", "12:00")
    drag(page, "end", 1440)
    check("[ручки] конец до самого края — это 24:00, а не «следующие сутки»: «14 ч», линейка не закрыта", page.locator("#pickup-end").input_value() == "00:00" and page.locator(".tr-ruler.is-locked").count() == 0 and caption(page) == "14 ч", (times(page), caption(page)))
    page.fill("#pickup-start", "20:00"); page.fill("#pickup-end", "00:00")
    check("[ночь] 20:00–00:00 — это 4 часа до конца суток, а не ночное окно", caption(page) == "4 ч" and page.locator(".tr-ruler.is-locked").count() == 0, caption(page))
    page.fill("#pickup-start", "18:00"); page.fill("#pickup-end", "02:00")
    s0, s1 = span_edges(page)
    check("[ночь] 18:00–02:00: подпись «8 ч · до 02:00 следующего дня», линейка закрыта, полоса уходит до края суток",
          "8 ч" in caption(page) and "до 02:00 следующего дня" in caption(page) and page.locator(".tr-ruler.is-locked").count() == 1 and close(s0, 18 / 24) and close(s1, 1.0), (caption(page), s0, s1))
    before = times(page); click_rail(page, 12 * 60)
    check("[ночь] закрытая линейка не реагирует на касания (время вводят в полях)", times(page) == before, (before, times(page)))
    shot(page, "window_overnight.png", ".when")
    # отправка: сегодня, через полночь
    fill_form(page, "Окно через полночь")
    page.fill("#offer-best-before", (read_window(page)[1] + timedelta(days=1)).strftime("%Y-%m-%dT%H:%M")); submit_form(page)
    post = next((x[2] for x in st["posts"] if x[:2] == ("POST", "/offers")), None)
    check("[сервер] окно через полночь уходит как 18:00 → 02:00 следующего дня (по Москве: 15:00Z → 23:00Z)", post is not None and post["pickupStart"] == "2026-12-07T15:00:00.000Z" and post["pickupEnd"] == "2026-12-07T23:00:00.000Z", post and (post["pickupStart"], post["pickupEnd"]))
    ctx.close()

    ctx, page, st, errs = open_page(b, D, hours=None)
    new_offer(page)
    page.locator("label[for='pickup-day-2026-12-08']").click(); page.fill("#pickup-start", "09:00"); page.fill("#pickup-end", "11:30")
    check("[окно] «Завтра»: время не сбросилось (09:00–11:30), подпись «2 ч 30 мин»", times(page) == ("09:00", "11:30") and caption(page) == "2 ч 30 мин", (times(page), caption(page)))
    fill_form(page, "Завтрашнее окно")
    page.fill("#offer-best-before", (read_window(page)[1] + timedelta(days=1)).strftime("%Y-%m-%dT%H:%M")); submit_form(page)
    post = next((x[2] for x in st["posts"] if x[:2] == ("POST", "/offers")), None)
    check("[сервер] завтра 09:00–11:30 уходит как 2026-12-08 06:00Z–08:30Z", post is not None and post["pickupStart"] == "2026-12-08T06:00:00.000Z" and post["pickupEnd"] == "2026-12-08T08:30:00.000Z", post and (post["pickupStart"], post["pickupEnd"]))
    check("[сервер] форма закрылась после сохранения", page.locator("#pickup-day").count() == 0)
    check("[окно] нет JS-ошибок", not errs, errs[:3]); ctx.close()

    # ---------- 3. Повтор по дням недели: часы берутся из блока «Самовывоз» ----------
    ctx, page, st, errs = open_page(b, D)
    new_offer(page); dlg = page.get_by_role("dialog")
    check("[повтор] пока переключатель выключен — блока дней нет", dlg.locator(".days-strip").count() == 0 and page.locator("#offer-repeat").is_checked() is False)
    page.fill("#pickup-start", "15:00"); page.fill("#pickup-end", "17:30")
    page.locator("#offer-repeat").check()
    strip = dlg.locator(".days-strip button"); pressed = lambda: [x.get_attribute("aria-pressed") for x in strip.all()]
    check("[повтор] семь кнопок «пн…вс» в одну полосу; по умолчанию будни нажаты, «Будни» подсвечены", strip.count() == 7 and pressed() == ["true"] * 5 + ["false"] * 2 and dlg.get_by_role("button", name="Будни").get_attribute("aria-pressed") == "true", pressed())
    ys = {round(x.bounding_box()["y"]) for x in strip.all()}
    check("[повтор] все семь дней лежат в одном ряду", len(ys) == 1, ys)
    dlg.get_by_role("button", name="Каждый день").click()
    check("[повтор] «Каждый день» → все семь нажаты, набор подсвечен", pressed() == ["true"] * 7 and dlg.get_by_role("button", name="Каждый день").get_attribute("aria-pressed") == "true", pressed())
    dlg.get_by_role("button", name="вс", exact=True).click()
    check("[повтор] снять «вс» → шесть нажаты, «Каждый день» уже не подсвечен", pressed() == ["true"] * 6 + ["false"] and dlg.get_by_role("button", name="Каждый день").get_attribute("aria-pressed") == "false", pressed())
    dlg.get_by_role("button", name="вс", exact=True).click()
    summary = dlg.locator(".repeat-summary").inner_text()
    check("[повтор] сводка читается человеческим языком и содержит часы из блока «Самовывоз» (15:00–17:30)", "15:00–17:30" in summary and "Дальше:" in summary, summary[:200])
    page.fill("#pickup-end", "18:00")
    check("[повтор] сводка следует за временем: поменяли конец — в сводке 15:00–18:00", "15:00–18:00" in dlg.locator(".repeat-summary").inner_text())
    dlg.get_by_role("radio", name="за 6 ч").check()
    check("[повтор] «Показывать на витрине»: плитки «в начале / за 1 ч / … / за сутки», выбрано «за 6 ч»", dlg.locator("#offer-lead input").count() == 6 and dlg.locator("#offer-lead input:checked").get_attribute("value") == "360", dlg.locator("#offer-lead").inner_text()[:100])
    shot(page, "window_repeat.png", ".repeat")
    fill_form(page, "Ежедневный круассан")
    page.fill("#offer-best-before", (read_window(page)[1] + timedelta(days=1)).strftime("%Y-%m-%dT%H:%M")); submit_form(page, "Выложить и повторять")
    offer_post = next((x[2] for x in st["posts"] if x[:2] == ("POST", "/offers")), None); sched = next((x[2] for x in st["posts"] if x[:2] == ("POST", "/offer-schedules")), None)
    check("[повтор] на сервер ушли оффер и шаблон: дни пн–вс, 15:00–18:00, выкладка за 6 часов, пояс заведения",
          offer_post is not None and sched is not None and sched["daysOfWeek"] == [1, 2, 3, 4, 5, 6, 7] and sched["pickupStartTime"] == "15:00" and sched["pickupEndTime"] == "18:00"
          and sched["publishLeadMinutes"] == 360 and sched["timezone"] == "Europe/Moscow" and sched.get("linkOfferId") == "o-new", (offer_post and offer_post.get("pickupStart"), sched))
    check("[повтор] нет JS-ошибок", not errs, errs[:3]); ctx.close()

    # ---------- 4. Правка оффера ----------
    ctx, page, st, errs = open_page(b, D)
    page.locator("tr", has_text="Сет роллов дня").get_by_role("button", name="Изменить").click(); page.wait_for_selector("#pickup-day"); dlg = page.get_by_role("dialog")
    check("[правка] окно уже выставленного оффера показано как есть: сегодня 13:37–16:07", times(page) == ("13:37", "16:07") and page.locator("#pickup-day input:checked").get_attribute("value") == "2026-12-07" and page.locator("#pickup-day input").count() == 2, times(page))
    check("[правка] у правки нет блока автоповтора, а окно без изменений — без предупреждений", dlg.locator(".repeat").count() == 0 and problem(page) is None, problem(page))
    page.fill("#pickup-end", "23:00")
    check("[правка] сдвинули конец за закрытие — предупреждение появляется", problem(page) is not None and "закрывается в 22:00" in problem(page), problem(page))
    page.keyboard.press("Escape")
    page.locator("tr", has_text="Старый оффер").get_by_role("button", name="Изменить").click(); page.wait_for_selector("#pickup-day")
    old = page.locator("#pickup-day input")
    check("[правка] у оффера с датой вне «сегодня/завтра» появляется третья плитка с его днём (4 дек), она выбрана",
          old.count() == 3 and page.locator("#pickup-day input:checked").get_attribute("value") == "2026-12-04" and "4 дек" in page.locator("#pickup-day").inner_text(), page.locator("#pickup-day").inner_text())
    check("[правка] прошедшее окно архивного оффера без изменений не ругается", problem(page) is None, problem(page))
    check("[правка] нет JS-ошибок", not errs, errs[:3]); ctx.close()

    # ---------- 4б. Длинный список офферов: новые первыми и «Показать ещё» ----------
    ctx = b.new_context(viewport=D, locale="ru-RU", timezone_id="Europe/Moscow"); st = make_state(HOURS)
    base = st["offers"][0]
    # 120 архивных, закончившихся давно, и один свежий «будущий» оффер: по возрастанию он оказался бы 121-м
    st["offers"] = [{**base, "id": f"old{i}", "title": f"Старый {i:03d}", "status": "ARCHIVED", "pickupStart": iso(NOW - timedelta(days=200 - i, hours=3)), "pickupEnd": iso(NOW - timedelta(days=200 - i))} for i in range(120)]
    st["offers"].append({**base, "id": "fresh", "title": "Свежий оффер на завтра", "pickupStart": iso(NOW + timedelta(hours=10)), "pickupEnd": iso(NOW + timedelta(hours=13))})
    ctx.add_init_script("localStorage.setItem('apetite.admin.accessToken','fake.a'); localStorage.setItem('apetite.admin.refreshToken','fake.r');")
    install(ctx, st); ctx.clock.set_fixed_time(NOW); page = ctx.new_page(); page.goto(BASE + "/offers", wait_until="networkidle"); page.wait_for_timeout(800)
    first_row = page.locator("tbody tr").first.inner_text()
    check("[список] свежий оффер виден на первой странице, хотя офферов больше сотни (сначала новые и будущие)", "Свежий оффер на завтра" in first_row and page.locator("tbody tr").count() == 50, first_row[:60])
    check("[список] запрос уходит с order=desc и постраничным размером 50", st["list_queries"][0].get("order") == "desc" and st["list_queries"][0].get("pageSize") == "50", st["list_queries"][:1])
    more = page.get_by_test_id("offers-load-more")
    check("[список] кнопка «Показать ещё (71)» считает остаток", more.count() == 1 and "71" in more.inner_text(), more.count() and more.inner_text())
    more.click(); page.wait_for_timeout(500)
    check("[список] «Показать ещё» дописывает вторую страницу (100 строк, без дублей), остаток 21", page.locator("tbody tr").count() == 100 and page.get_by_test_id("offers-load-more").inner_text().find("21") >= 0, page.locator("tbody tr").count())
    page.get_by_test_id("offers-load-more").click(); page.wait_for_timeout(500)
    titles = [t.strip() for t in page.locator("tbody tr td:first-child").all_inner_texts()]
    check("[список] после третьей страницы все 121 строк, кнопка исчезла", page.locator("tbody tr").count() == 121 and page.get_by_test_id("offers-load-more").count() == 0, page.locator("tbody tr").count())
    ctx.close()

    # ---------- 5. Телефоны: 320 / 360 / 390 — никакого горизонтального переполнения, крупные цели нажатия ----------
    for width in (320, 360, 390):
        tag = f"телефон {width}"
        vp = {"width": width, "height": 740}
        ctx, page, st, errs = open_page(b, vp)
        check(f"[{tag}] /offers: нет горизонтального переполнения страницы", page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth") <= 0)
        new_offer(page); modal_ok(page, "новый оффер", tag)
        geo = page.evaluate("""() => { const h = s => [...document.querySelectorAll(s)].map(e => Math.round(e.getBoundingClientRect().height)); const w = s => [...document.querySelectorAll(s)].map(e => Math.round(e.getBoundingClientRect().width));
          return { tiles: h('#pickup-day label'), time: h('.tr-time'), timeW: w('.tr-time') }; }""")
        check(f"[{tag}] плитки дня и поля времени не ниже 44 px, поля времени не уже 110 px", min(geo["tiles"]) >= 44 and min(geo["time"]) >= 44 and min(geo["timeW"]) >= 110, geo)
        shot(page, f"window_{width}.png", ".when")
        page.locator("#offer-repeat").check(); modal_ok(page, "новый оффер с автоповтором", tag)
        days = page.evaluate("""() => [...document.querySelectorAll('.days-strip button')].map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; })""")
        check(f"[{tag}] семь дней недели в ряд: кнопки не уже 32 и не ниже 44 px", len(days) == 7 and min(d[0] for d in days) >= 32 and min(d[1] for d in days) >= 44, days)
        shot(page, f"window_{width}_repeat.png", ".repeat")
        page.keyboard.press("Escape")
        page.locator("tr", has_text="Сет роллов дня").get_by_role("button", name="Изменить").click(); page.wait_for_selector("#pickup-day"); modal_ok(page, "правка оффера", tag)
        page.keyboard.press("Escape")
        page.locator("li", has_text="Круассаны").get_by_role("button", name="Изменить").click(); page.wait_for_selector("#sch-start"); modal_ok(page, "шаблон автовыкладки", tag)
        check(f"[{tag}] шаблон: у времени те же поля #sch-start/#sch-end и линейка", page.locator("#sch-start").input_value() == "18:00" and page.locator("#sch-end").input_value() == "21:00" and page.locator("[data-testid=time-ruler]").count() == 1)
        shot(page, f"window_{width}_schedule.png", ".tr")
        page.keyboard.press("Escape")
        page.locator("section", has=page.locator("[data-testid=working-hours-summary]")).get_by_role("button", name="Изменить").click(); page.wait_for_timeout(400); modal_ok(page, "часы работы", tag)
        rows = page.evaluate("""() => [...document.querySelectorAll('[data-day]')].map(r => { const t = [...r.querySelectorAll('input[type=time]')].map(i => i.getBoundingClientRect()); const c = r.querySelector('input[type=checkbox]').getBoundingClientRect();
          return { n: t.length, line: t.length === 2 && Math.abs(t[0].top - t[1].top) < 2 && Math.abs(c.top - t[0].top) < 30, minW: Math.round(Math.min(...t.map(x => x.width))), h: Math.round(r.getBoundingClientRect().height) }; })""")
        check(f"[{tag}] часы работы: у каждого из 7 дней галочка и оба времени в одной строке, поля не уже 80 px", len(rows) == 7 and all(r["n"] == 2 and r["line"] and r["minW"] >= 80 for r in rows), rows[:2])
        shot(page, f"window_{width}_hours.png", ".modal-head")
        check(f"[{tag}] нет JS-ошибок", not errs, errs[:3]); ctx.close()
        ctx, page, st, errs = open_page(b, vp, role="ADMIN", path="/platform/businesses")
        page.get_by_role("button", name=re.compile("Онбординг заведения")).click(); page.wait_for_timeout(400); modal_ok(page, "онбординг заведения", tag)
        ctx.close()
    b.close()

print(f"\nTOTAL: {sum(results)}/{len(results)} passed"); sys.exit(0 if all(results) else 1)
