"""Run the reader's synthetic browser checks on a clean GitHub-hosted runner."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from pathlib import Path
import os, re, shutil, subprocess, tempfile, threading

here = Path(__file__).resolve().parents[1]
chrome = os.environ.get('CHROME_BIN') or shutil.which('google-chrome') or shutil.which('chromium')
if not chrome:
    raise SystemExit('Chrome is required')
handler = partial(SimpleHTTPRequestHandler, directory=str(here))
with ThreadingHTTPServer(('127.0.0.1',0),handler) as server, tempfile.TemporaryDirectory() as profile:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    url = f'http://127.0.0.1:{server.server_port}/tests/check.html'
    result = subprocess.run([chrome, '--headless', '--disable-gpu', '--no-first-run',
              '--disable-background-networking', '--user-data-dir='+profile,
              '--virtual-time-budget=12000', '--dump-dom', url],
              timeout=65, capture_output=True, text=True)
    server.shutdown()
    report = re.search(r'<h1 id="report">([^<]+)',result.stdout)
    lines = re.findall(r'<article[^>]*>([^<]*)',result.stdout)
    print('\n'.join(lines))
    print(report.group(1) if report else 'No test report')
    if result.returncode or not report or not re.fullmatch(r'\d+ passed · 0 failed',report.group(1)) or len(lines)<30:
        print(result.stderr[-1600:])
        raise SystemExit('Chrome checks did not pass')
