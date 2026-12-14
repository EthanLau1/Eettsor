"""同步本地交付物 / Build and verify local copies without publishing."""
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import os
import subprocess
import sys
import zipfile

ROOT = Path(__file__).resolve().parents[1]
os.chdir(ROOT)
DIST = Path('dist')
OFFLINE = DIST / 'offline'
CONFIG = Path('.local/export.json')
options = json.loads(CONFIG.read_text()) if CONFIG.is_file() else {}
DELIVERY = Path(options.get('output', 'dist/packages'))
STANDBY = DELIVERY / options.get('extras', 'demo')
PDF = Path('Gamma-Exit-Deck.pdf')
MANIFEST = DIST / 'delivery.json'
NOTES = [DELIVERY / name for name in options.get('notes', [])]


def sources():
    data = subprocess.check_output(['git','ls-files','-z'])
    paths = [Path(x) for x in data.decode().split('\0') if x]
    if any(p.is_symlink() or not p.is_file() or '.local' in p.parts for p in paths):
        raise SystemExit('请检查源码文件 / Check source files')
    return paths


def hashes(paths):
    return {str(p): sha256(p.read_bytes()).hexdigest() for p in paths if p.is_file()}


def archive(path, entries):
    with zipfile.ZipFile(path,'w',compression=zipfile.ZIP_DEFLATED) as z:
        for name,src in entries.items():
            z.write(src,str(name))
    with zipfile.ZipFile(path) as z:
        for name,src in entries.items():
            if z.read(str(name)) != src.read_bytes():
                raise ValueError(name)


def check():
    if not MANIFEST.exists():
        raise SystemExit('还没生成交付包 / Run npm run deliver')
    saved = json.loads(MANIFEST.read_text())
    current = hashes(sources()+NOTES+[Path(p) for p in saved])
    changed = sorted(p for p in saved.keys() | current.keys() if saved.get(p) != current.get(p))
    if changed:
        raise SystemExit('请重新同步 / Out of date: '+', '.join(changed))
    print('文件一致 / Verified',len(current))


def build(out):
    src = sources()
    before = hashes(src+NOTES)
    if len(hashes(NOTES)) != len(NOTES):
        raise SystemExit('缺少指定文件 / Missing input files')
    subprocess.run(['node','tools/build.js','--offline','--worker'],check=True)
    subprocess.run(['npm','test'],check=True)
    subprocess.run([sys.executable,'tools/release.py',str(out),'--video'],check=True,
                   env=dict(os.environ,GE_ENGINE='edge'))
    copies = {dest:out/PDF for dest in [PDF,OFFLINE/PDF,DELIVERY/'Gamma Exit Demo Deck.pdf',STANDBY/'Gamma Exit.pdf']}
    copies[Path('mvp.mjs')] = DIST/'standalone.mjs'
    copies[STANDBY/options.get('deck', 'index.html')] = DIST/'deck.html'
    copies[STANDBY/'Gamma Exit.mp4'] = out/'Gamma Exit.mp4'
    files = {Path(f):OFFLINE/f for f in ['mvp.mjs','inspect-handover.mjs','history.json','README.md','THIRD-PARTY-LICENSES.txt']}
    for name in ('index.html','app.js','styles.css','scale.js','workspace.js','workspace.css','audit.js','audit.css'):
        f = Path('dist/web')/name
        files[f] = OFFLINE/f
    files[PDF] = out/PDF
    for dest,entries in [
        (DELIVERY/'Gamma-Exit-MVP.zip',files),
        (DELIVERY/options.get('review', 'Gamma-Exit-Review.zip'),{**files,'tests/verify-export.mjs':Path('tests/verify-export.mjs')}),
        (STANDBY/'Eettsor-source.zip',{Path('Eettsor')/f:copies.get(f,f) for f in src})
    ]:
        archive(out/dest.name,entries)
        copies[dest] = out/dest.name
    if hashes(sources()+NOTES) != before:
        raise SystemExit('构建时源码已变，请重跑 / Source changed during build')
    built = [DIST/'deck.html', DIST/'standalone.mjs', DIST/'server/index.js', DIST/'drizzle/0000_sessions.sql']
    for asset in files:
        if asset.parent == Path('dist/web'):
            if asset.read_bytes() != files[asset].read_bytes():
                raise ValueError('本地页面与离线包不一致 / Offline asset differs: '+str(asset))
            built.append(asset)
    built.extend(p for p in files.values() if p!=out/PDF)
    for dest,origin in copies.items():
        dest.parent.mkdir(parents=True,exist_ok=True)
        tmp = dest.with_suffix(dest.suffix+'.tmp')
        tmp.write_bytes(origin.read_bytes())
        tmp.replace(dest)
    required = set(src+NOTES+list(copies)+built)
    missing = sorted(str(p) for p in required if not p.is_file())
    if missing:
        raise SystemExit('缺少交付文件 / Missing files: '+', '.join(missing))
    MANIFEST.write_text(json.dumps(hashes(sorted(required)),
                                   ensure_ascii=False,indent=2))
    check()


if __name__ == '__main__':
    if sys.argv[1:]==['--check']:
        check()
    elif len(sys.argv)==1:
        DIST.mkdir(exist_ok=True)
        with TemporaryDirectory(dir=DIST) as folder:
            build(Path(folder))
    else:
        raise SystemExit('tools/deliver.py [--check]')
