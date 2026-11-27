import sys, time
import os, pathlib
from playwright.sync_api import sync_playwright
PAGE = (pathlib.Path(__file__).resolve().parent.parent / 'dist' / 'index.html').as_uri()
CHROME = os.environ.get('CHROME_PATH')  # optional: path to a Chrome/Chromium binary
url = PAGE + (sys.argv[2] if len(sys.argv) > 2 else '')
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, headless=True,
        args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'])
    pg = b.new_page(viewport={'width': 390, 'height': 760}, device_scale_factor=2)
    logs = []
    pg.on('console', lambda m: logs.append(f'{m.type}: {m.text}'))
    pg.on('pageerror', lambda e: logs.append(f'PAGEERROR: {e}'))
    t0 = time.time(); pg.goto(url)
    pg.wait_for_function("!document.getElementById('loading')", timeout=300000)
    print('ready in', round(time.time() - t0, 1), 's')
    fr = pg.evaluate("""() => new Promise(res => { let n = 0; const t0 = performance.now(); function f(){ n++; if (performance.now() - t0 < 8000) requestAnimationFrame(f); else res(n / ((performance.now() - t0) / 1000)); } requestAnimationFrame(f); })""")
    print('fps (software GL):', round(fr, 2))
    pg.screenshot(path=sys.argv[1])
    for l in logs[:20]: print(l)
    b.close()
