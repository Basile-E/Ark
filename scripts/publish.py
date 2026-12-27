"""Publish an already tested, committed release using the maintainer's GitHub CLI."""
import pathlib, subprocess, sys
from manifest import ROOT, UPDATES, REPO, manifest, encode, checksums

def run(*args):
    return subprocess.check_output(args,cwd=ROOT,text=True).strip()

archive=pathlib.Path(sys.argv[1]).resolve()
extras=list(map(pathlib.Path,sys.argv[2:]))
data=manifest(archive)
tag=data['tag']
folder=UPDATES/'releases'/data['version']
if run('git','status','--porcelain') or run('git','branch','--show-current')!='main':
    sys.exit('Utiliser une branche main propre')
if run('git','remote','get-url','--push','origin')!='git@github.com:'+REPO+'.git':
    sys.exit('Destination à vérifier')
for file in (folder/'windows-x64.json',UPDATES/'channels/stable/windows-x64.json'):
    if file.read_text(encoding='utf-8')!=encode(data):
        sys.exit('Manifeste à régénérer')
if (folder/'SHA256SUMS').read_text()!=checksums(data,extras):
    sys.exit('Empreinte à régénérer')
run('gh','auth','status','--hostname','github.com')
run('git','tag','-a',tag,'-m','Ark '+tag)
run('git','push','--atomic','origin','main','refs/tags/'+tag)
print(run('gh','release','create',tag,str(archive),*map(str,extras),str(folder/'windows-x64.json'),
          str(folder/'SHA256SUMS'),'--repo',REPO,'--verify-tag','--title','Ark '+tag,
          '--notes-file',str(folder/'notes.md')))
