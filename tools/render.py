import sys, time, base64, io, json
import os, pathlib
from playwright.sync_api import sync_playwright
PAGE = (pathlib.Path(__file__).resolve().parent.parent / 'dist' / 'index.html').as_uri()
CHROME = os.environ.get('CHROME_PATH')  # optional: path to a Chrome/Chromium binary
from PIL import Image

# usage: render.py view out.png [w h ss] [extra query]
view = sys.argv[1]; out = sys.argv[2]
w = int(sys.argv[3]) if len(sys.argv) > 3 else 900
h = int(sys.argv[4]) if len(sys.argv) > 4 else 600
ss = int(sys.argv[5]) if len(sys.argv) > 5 else 1
extra = sys.argv[6] if len(sys.argv) > 6 else ''
url = f'{PAGE}?still={view}&w={w}&h={h}&ss={ss}{extra}'
t0 = time.time()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, headless=True,
        args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl',
              '--allow-file-access-from-files', '--disable-gpu-watchdog', '--disable-features=GpuWatchdog'])
    pg = b.new_page(viewport={'width': 900, 'height': 600})
    logs = []
    pg.on('console', lambda m: logs.append(f'{m.type}: {m.text}'))
    pg.on('pageerror', lambda e: logs.append(f'PAGEERROR: {e}'))
    pg.goto(url, timeout=600000)
    try:
        pg.wait_for_function('window.__done === true', timeout=900000, polling=1000)
    except Exception as e:
        print('TIMEOUT/ERR', e)
    for l in logs[:30]: print(l)
    stats = pg.evaluate('window.__stats || null'); print('stats', json.dumps(stats))
    data = pg.evaluate("document.querySelector('#app canvas').toDataURL('image/png')")
    img = Image.open(io.BytesIO(base64.b64decode(data.split(',')[1]))).convert('RGB')
    if ss > 1: img = img.resize((w, h), Image.LANCZOS)
    img.save(out)
    b.close()
print('done in', round(time.time() - t0, 1), 's ->', out)
