"""Prepare a deterministic, versioned reader ZIP and its public update record."""
from pathlib import Path
from io import BytesIO
from zipfile import ZipFile, ZipInfo
from hashlib import sha256
import json
import re
import sys

here = Path(__file__).resolve().parent
root = here.parent
version = (here / 'VERSION').read_text().strip()
if not re.fullmatch(r'(0|[1-9]\d{0,5})(\.(0|[1-9]\d{0,5})){2}',version):
    raise ValueError('Expected a numeric X.Y.Z release version')

name = f'Blink-Reader-{version}.zip'
package = root / 'packages' / name
manifest = root / 'updates' / 'reader.json'
data = BytesIO()
with ZipFile(data, 'w') as archive:
    for path in ['Blink-Reader.html','icons/Blink.ico','type/OFL.txt','START-HERE.txt']:
        info = ZipInfo(path, (2026, 1, 1, 0, 0, 0))
        info.create_system = 3
        info.external_attr = 0o100644 << 16
        archive.writestr(info, (here / path).read_bytes())
raw = data.getvalue()
record = dict(schema=1, product='blink-reader', version=version,
              url=f'https://raw.githubusercontent.com/ProjecttLab/Blink/main/packages/{name}',
              bytes=len(raw), sha256=sha256(raw).hexdigest())
meta = (json.dumps(record, indent=2) + '\n').encode()
if sys.argv[1:] == ['--check']:
    if package.read_bytes() != raw or manifest.read_bytes() != meta:
        raise SystemExit('Release files are stale. Rebuild and check the version.')
else:
    if package.exists() and package.read_bytes()!=raw:
        raise SystemExit('This package exists. Increase reader/VERSION before publishing a changed release.')
    for path, content in [(package,raw),(manifest,meta)]:
        path.parent.mkdir(exist_ok=True)
        path.write_bytes(content)
print(name, record['sha256'])
