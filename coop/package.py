# Run with Python 3 in the repository root after building into a clean folder.
from pathlib import Path
import hashlib
import json
import argparse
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
    if len(entries) < 30:
        raise ValueError('Incomplete package')
    actual = {p.relative_to(root).as_posix() for p in root.rglob('*') if p.is_file()}
    if entries != actual:
        raise ValueError('Unlisted package files: ' + str(actual ^ entries))
    return sorted(entries)


if __name__ == '__main__':
    version = json.loads(Path(__file__).with_name('settings.json').read_text(encoding='utf-8'))['version']
    parser = argparse.ArgumentParser()
    parser.add_argument('folder', type=Path)
    parser.add_argument('extract', nargs='?', type=Path)
    parser.add_argument('--self-test', action='store_true')
    args = parser.parse_args()
    folder = args.folder.resolve()
    files = verify(folder)
    base = 'Far-Bridge-' + version
    if base + '.html' not in files:
        raise ValueError('Unexpected version')
    archive = folder.parent / (base + ('-自测包.zip' if args.self_test else '-体验包.zip'))
    if args.self_test:
        base += '-自测'
    with zipfile.ZipFile(archive, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as out:
        for name in files:
            out.write(folder / name, base + '/' + name)
    with zipfile.ZipFile(archive) as source:
        if source.testzip() is not None:
            raise ValueError('Archive CRC did not match')
        if sorted(source.namelist()) != [base + '/' + name for name in files]:
            raise ValueError('Unexpected archive entries')
        if args.extract:
            dest = args.extract.resolve()
            dest.mkdir(parents=True, exist_ok=False)
            source.extractall(dest)
            verify(dest / base)
            if (dest / base / 'SHA256.txt').read_bytes() != (folder / 'SHA256.txt').read_bytes():
                raise ValueError('Extracted manifest differs')
    print(archive.name, hashlib.sha256(archive.read_bytes()).hexdigest())
