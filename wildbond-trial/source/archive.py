"""Optional convenience archive. The plain project stays intact next to the host."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import hashlib, json

root = Path(__file__).resolve().parents[1]
dest = root.parent / 'public' / 'wildbond-trial.zip'
dest.parent.mkdir(exist_ok=True)
reports = json.loads((root / 'source/export-checks.json').read_text())
manifest = json.loads((root / 'manifest.json').read_text())
for path, record in reports.items():
    binary = (root / path).read_bytes()
    assert binary[:4] == b'glTF' and hashlib.sha256(binary).hexdigest() == record['sha256']
    assert record['gltfValidator']['errors'] == record['gltfValidator']['warnings'] == 0
for entry in manifest['creatures'] + manifest['environment']:
    assert (root / entry['source']).stat().st_size > 1000
    assert entry['export'] in reports
for name in ['lineup','island','mosskip','cindlet','riftwing']:
    assert (root / 'previews' / (name + '.jpg')).stat().st_size > 10000
with ZipFile(dest, 'w', compression=ZIP_DEFLATED, compresslevel=7) as archive:
    for p in sorted(root.rglob('*')):
        relative = p.relative_to(root)
        if not p.is_file() or any(s.startswith('.') or s in {'__pycache__','node_modules'} for s in relative.parts):
            continue
        archive.write(p, str(root.name / relative))
with ZipFile(dest, 'r') as z:
    assert not z.testzip()
    assert len([p for p in z.namelist() if p.endswith('.glb')])==52
    assert len([p for p in z.namelist() if p.endswith('.blend')])==22
    assert 'wildbond-trial/demo/index.html' in z.namelist()
    print('Verified', len(z.namelist()), 'files,', dest.stat().st_size, 'bytes')