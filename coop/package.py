# Run with Python 3 in the repository root after building into a clean folder.
from pathlib import Path
import hashlib
import json
import sys
import zipfile


def verify(root):
    manifest = root / 'SHA256.txt'
    entries = {'SHA256.txt'}
    for line in manifest.read_text(encoding='utf-8').splitlines():
        digest, name = line.split('  ', 1)
        if name in entries or Path(name).is_absolute() or '..' in Path(name).parts:
            raise ValueError(name)
        if hashlib.sha256((root / name).read_bytes()).hexdigest() != digest:
            raise ValueError('File mismatch: ' + name)
        entries.add(name)
    if len(entries) != 16:
        raise ValueError('Wrong number of files')
    return sorted(entries)


if __name__ == '__main__':
    version = json.loads(Path(__file__).with_name('settings.json').read_text(encoding='utf-8'))['version']
    folder = Path(sys.argv[1]).resolve()
    files = verify(folder)
    base = 'Far-Bridge-' + version
    if base + '.html' not in files:
        raise ValueError('Unexpected version')
    archive = folder.parent / (base + '-体验包.zip')
    with zipfile.ZipFile(archive, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as out:
        for name in files:
            out.write(folder / name, base + '/' + name)
    with zipfile.ZipFile(archive) as source:
        if source.testzip() is not None:
            raise ValueError('Archive CRC did not match')
        if len(sys.argv) > 2:
            dest = Path(sys.argv[2]).resolve()
            dest.mkdir(parents=True, exist_ok=False)
            source.extractall(dest)
            verify(dest / base)
    print(archive.name, hashlib.sha256(archive.read_bytes()).hexdigest())
