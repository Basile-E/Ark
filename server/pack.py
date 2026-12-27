from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import sys
root=Path(__file__).resolve().parents[1]
with ZipFile(sys.argv[1]) as src, ZipFile(sys.argv[2],'w',ZIP_DEFLATED,compresslevel=2) as z:
    for name in src.namelist():
        if name=='resources/default_app.asar' or name.endswith('/'):continue
        z.writestr('Ark Server.exe' if name=='electron.exe' else name,src.read(name))
    for name in ['yauzl','fd-slicer','pend','buffer-crc32']:
        for f in ['index.js','package.json','LICENSE']:
            z.write(root/'hub/node_modules'/name/f,'resources/app/node_modules/'+name+'/'+f)
    for f in ['hub/NOTICE.txt','hub/ascendara.js','hub/ascendara.css','server/direct.cjs','hub/shell.js','hub/themes.css','hub/landscape.svg','hub/database.cjs','hub/identity.cjs','hub/upload.cjs','server/upload.cjs','hub/files.js','server/library.cjs','server/releases.cjs','server/scanner.cjs','server/update.cjs','hub/meta.cjs','hub/style.css','hub/queue.js','hub/personal.cjs','hub/tree.cjs','hub/seven.cjs','hub/download.cjs','hub/unzip.cjs','server/share.cjs','hub/catalog.cjs','hub/main.cjs','hub/preload.cjs','hub/index.html','hub/ui.js','hub/remote.cjs','server/api.cjs','server/main.cjs','server/portable.cjs','server/preload.cjs','server/ui.js','server/index.html','electron/modules/downloads/privateSourceCore.js']:
        z.write(root/f,'resources/app/'+f)
    z.writestr('resources/app/package.json','{"name":"ark","version":"0.8.1","main":"server/portable.cjs"}')
    z.writestr('Ark.exe',src.read('electron.exe'))
    z.write(root/'LICENSE','LICENSE-Ascendara.txt')
    z.write(root/'server/Guide.txt','Guide.txt')
with ZipFile(sys.argv[2]) as z:
    assert z.read('Ark.exe')[:2]==b'MZ' and z.read('Ark Server.exe')[:2]==b'MZ'
    assert z.testzip() is None
    print(len(z.namelist()),'files OK')
