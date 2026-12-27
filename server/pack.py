from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import sys
root=Path(__file__).resolve().parents[1]
with ZipFile(sys.argv[1]) as src, ZipFile(sys.argv[2],'w',ZIP_DEFLATED,compresslevel=2) as z:
    for name in src.namelist():
        if name=='resources/default_app.asar' or name.endswith('/'):continue
        z.writestr('GameHub Server.exe' if name=='electron.exe' else name,src.read(name))
    for name in ['yauzl','fd-slicer','pend','buffer-crc32']:
        for f in ['index.js','package.json','LICENSE']:
            z.write(root/'hub/node_modules'/name/f,'resources/app/node_modules/'+name+'/'+f)
    for f in ['server/scanner.cjs','server/update.cjs','hub/meta.cjs','hub/style.css','hub/queue.js','hub/personal.cjs','hub/tree.cjs','hub/seven.cjs','hub/download.cjs','hub/unzip.cjs','server/share.cjs','hub/catalog.cjs','hub/main.cjs','hub/preload.cjs','hub/index.html','hub/ui.js','hub/remote.cjs','server/api.cjs','server/main.cjs','server/portable.cjs','server/preload.cjs','server/ui.js','server/index.html','electron/modules/downloads/privateSourceCore.js']:
        z.write(root/f,'resources/app/'+f)
    z.writestr('resources/app/package.json','{"name":"gamehub-personal","version":"0.5.0","main":"server/portable.cjs"}')
    z.writestr('GameHub Launcher.cmd','@echo off\r\nstart "" "%~dp0GameHub Server.exe" --launcher\r\n')
    z.write(root/'LICENSE','LICENSE-Ascendara.txt')
    z.write(root/'server/Guide.txt','Guide.txt')
with ZipFile(sys.argv[2]) as z:
    assert z.read('GameHub Server.exe')[:2]==b'MZ'
    assert z.testzip() is None
    print(len(z.namelist()),'files OK')
