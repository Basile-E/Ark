"""Build on an Apple Silicon Mac after npm ci --prefix hub."""
import json, pathlib, plistlib, platform, shutil, subprocess, sys, tempfile
root=pathlib.Path(__file__).resolve().parents[1]
dist=root/'hub/node_modules/electron/dist'
version=json.loads((root/'hub/package.json').read_text())['version']
assert platform.machine()=='arm64'
output=pathlib.Path(sys.argv[1]).resolve()
with tempfile.TemporaryDirectory() as tmp:
    app=pathlib.Path(tmp)/'Ark.app'
    shutil.copytree(dist/'Electron.app',app,symlinks=True,copy_function=shutil.copy)
    contents=app/'Contents'
    plist=contents/'Info.plist'
    info=plistlib.loads(plist.read_bytes())
    info.update(CFBundleName='Ark',CFBundleDisplayName='Ark',CFBundleExecutable='Ark',
        CFBundleIdentifier='io.basile.ark',CFBundleShortVersionString=version,CFBundleVersion=version,
        NSLocalNetworkUsageDescription='Ark se connecte à ton serveur de jeux sur le réseau local.')
    plist.write_bytes(plistlib.dumps(info))
    (contents/'MacOS/Electron').rename(contents/'MacOS/Ark')
    res=contents/'Resources'
    (res/'default_app.asar').unlink()
    dest=res/'app'
    dest.mkdir()
    (dest/'package.json').write_text(json.dumps(dict(name='ark',productName='Ark',version=version,main='hub/main.cjs')))
    def include(src,target):
        target.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(src,target)
    for name in ['releases.cjs','update.cjs']:
        include(root/'server'/name,dest/'server'/name)
    for name in 'NOTICE.txt ascendara.js ascendara.css shell.js themes.css landscape.svg database.cjs identity.cjs upload.cjs meta.cjs style.css queue.js files.js personal.cjs tree.cjs seven.cjs download.cjs unzip.cjs catalog.cjs main.cjs preload.cjs index.html ui.js remote.cjs'.split():
        include(root/'hub'/name,dest/'hub'/name)
    core='electron/modules/downloads/privateSourceCore.js'
    include(root/core,dest/core)
    for dep in ['yauzl','fd-slicer','pend','buffer-crc32']:
        for name in ['index.js','package.json','LICENSE']:
            rel=pathlib.Path('node_modules')/dep/name
            include(root/'hub'/rel,dest/rel)
    include(root/'LICENSE',res/'LICENSE-Ascendara.txt')
    for name in ['LICENSE','LICENSES.chromium.html']:
        include(dist/name,res/name)
    subprocess.run(['codesign','--force','--deep','--sign','-',app],check=True)
    subprocess.run(['codesign','--verify','--deep','--strict',app],check=True)
    subprocess.run(['ditto','-c','-k','--keepParent','--norsrc','--noextattr',app,output],check=True)
