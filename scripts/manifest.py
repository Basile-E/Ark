"""Generate the stable manifest from a packaged Ark build."""
import hashlib, json, pathlib, sys, zipfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
UPDATES = ROOT / 'updates'
REPO = 'Basile-E/Ark'

def encode(data):
    return json.dumps(data, ensure_ascii=False, indent=2) + '\n'

def verify_dependencies(z,prefix):
    for package in ('yauzl','pend','fd-slicer','buffer-crc32'):
        for filename in ('index.js','package.json'):
            name=prefix+'node_modules/'+package+'/'+filename
            if not z.read(name).strip():
                raise ValueError('Dépendance vide dans le ZIP '+name)

def manifest(archive):
    version = json.loads((ROOT/'server/package.json').read_text())['version']
    with zipfile.ZipFile(archive) as z:
        verify_dependencies(z,'resources/app/')
        pkg = json.loads(z.read('resources/app/package.json'))
        if pkg['name'] != 'ark' or pkg['version'] != version or z.testzip():
            raise ValueError('Version ou archive incorrecte')
        for name in ['Ark Server.exe','Ark.exe']:
            z.getinfo(name)
        for name in z.namelist():
            if name.startswith(('resources/app/hub/', 'resources/app/server/', 'resources/app/electron/')):
                if z.read(name) != (ROOT/name[len('resources/app/'):]).read_bytes():
                    raise ValueError('Source différente dans le ZIP : '+name)
    digest = hashlib.sha256()
    with archive.open('rb') as src:
        for chunk in iter(lambda: src.read(1048576), b''):
            digest.update(chunk)
    tag = 'v'+version
    return dict(schema=1,channel='stable',platform='win32',arch='x64',version=version,
                repository=REPO,tag=tag,asset=archive.name,size=archive.stat().st_size,
                sha256=digest.hexdigest(),release='https://github.com/'+REPO+'/releases/tag/'+tag,
                notes='updates/releases/'+version+'/notes.md')

def checksums(data,extras):
    lines=[data['sha256']+'  '+data['asset']]
    for path in extras:
        if path.name!='Ark-'+data['version']+'-macOS-arm64.zip':
            raise ValueError('Version Mac incorrecte')
        with zipfile.ZipFile(path) as z:
            verify_dependencies(z,'Ark.app/Contents/Resources/app/')
        lines.append(hashlib.sha256(path.read_bytes()).hexdigest()+'  '+path.name)
    return '\n'.join(lines)+'\n'

if __name__ == '__main__':
    data = manifest(pathlib.Path(sys.argv[1]))
    release = UPDATES/'releases'/data['version']
    if not (release/'notes.md').is_file():
        raise ValueError('Notes de version manquantes')
    for folder in (release, UPDATES/'channels/stable'):
        folder.mkdir(parents=True,exist_ok=True)
        (folder/'windows-x64.json').write_text(encode(data),encoding='utf-8')
    (release/'SHA256SUMS').write_text(checksums(data,map(pathlib.Path,sys.argv[2:])))
