"""Подключается первой строкой в сайтовых QA-наборах: заранее «отвечает» на уведомление о хранении данных (apetite.web.storageNotice),
чтобы баннер внизу экрана не перехватывал клики и не дублировал кнопки вроде «Не сейчас». Само уведомление проверяет qa_web_notice.py.
Отключить: QA_KEEP_NOTICE=1."""
import os
from playwright.sync_api import Browser

SCRIPT = "try { if (location.port === '5174' || location.pathname.indexOf('/appetite/web') === 0) localStorage.setItem('apetite.web.storageNotice', 'ack'); } catch (e) {}"

if not os.environ.get("QA_KEEP_NOTICE") and not getattr(Browser.new_context, "_qa_consent", False):
    _orig = Browser.new_context

    def new_context(self, *args, **kwargs):
        ctx = _orig(self, *args, **kwargs)
        ctx.add_init_script(SCRIPT)
        return ctx

    new_context._qa_consent = True
    Browser.new_context = new_context
