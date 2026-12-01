"""Optional mobile smoke test. See README for Playwright setup."""
import os
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=root.parent))
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{server.server_port}/{root.name}/"
try:
    with sync_playwright() as pw:
        engine = os.getenv("BROWSER", "chromium")
        browser = getattr(pw, engine).launch(executable_path=os.getenv("BROWSER_EXECUTABLE"))
        context = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
        # Exercise a provider outage using only real dated snapshots from the package.
        context.add_init_script("""{
            const realFetch = window.fetch.bind(window);
            window.fetch = (url, options) => new URL(url, location.href).origin === location.origin
                ? realFetch(url, options)
                : Promise.reject(new TypeError('Upstream feed disconnected for this test'));
        }""")
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url)
        for width, height in [(390, 844), (375, 667), (320, 568)]:
            page.set_viewport_size({"width": width, "height": height})
            for screen, tabs in {
                "Today": ["Weather", "Wind", "Field"],
                "Forecast": ["Outlook", "Models", "Spread", "NWS"],
                "History": ["7 days", "30 days", "90 days"],
                "Radar": [],
            }.items():
                page.locator(f'nav [data-page="{screen}"]').click()
                for tab in tabs:
                    page.locator(f'[data-tab="{tab}"]').click()
                    page.wait_for_selector(".plot,.periods")
                    page.wait_for_selector('#screen[aria-busy="false"]')
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                if height >= 667:
                    assert page.evaluate("document.querySelector('main').scrollHeight <= document.querySelector('main').clientHeight + 1")
        page.locator("nav [data-page=Today]").click()
        page.locator('[data-tab=Weather]').click()
        page.locator(".plot").first.tap(position={"x": 140, "y": 20})
        cursors = page.locator(".cursor").evaluate_all("(els)=>els.map(e=>Number(e.getAttribute('x1')))")
        assert len(cursors) == 3 and min(cursors) > 5 and len(set(cursors)) == 1
        page.locator("#source").click()
        assert page.get_by_role("dialog").is_visible()
        page.locator("#dismiss").click()
        page.locator("#location").click()
        page.locator("#sheetbody details summary").click()
        for name, value in [("label", "Test location"), ("lat", "44"), ("lon", "-75")]:
            page.locator(f'#coords [name="{name}"]').fill(value)
        page.locator("#coords button").click()
        page.wait_for_selector(".empty")
        assert not page.locator(".plot").count()  # Never substitute Maidens for another location.
        page.locator("#location").click()
        page.locator("#saveplace").click()
        assert "Test location" in page.locator(".fav").last.inner_text()
        page.locator("[data-fav='0']").click()
        page.wait_for_selector(".plot")
        page.evaluate("navigator.serviceWorker.ready")
        page.wait_for_function("!!navigator.serviceWorker.controller")
        page.wait_for_function("Object.keys(localStorage).some(k => k.endsWith('.weather'))")
        page.wait_for_selector('#screen[aria-busy="false"]')
        server.shutdown()
        server.server_close()
        page.reload(wait_until="domcontentloaded")
        page.wait_for_selector(".plot")
        assert not errors, errors
        browser.close()
        print(f"{engine}: navigation, compact layout, cursor, saved location, outage isolation and offline reload passed")
finally:
    server.shutdown()
    server.server_close()
