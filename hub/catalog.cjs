const fs = require('node:fs/promises');
const path = require('node:path');
const core = require('../electron/modules/downloads/privateSourceCore.js');

async function scan(root) {
  const games = [],inventory=[];
  async function visit(dir) {
    const entries = await fs.readdir(dir, {withFileTypes:true});
    const files = entries.filter(e=>e.isFile()).map(e=>e.name).sort();
    for(const f of files)inventory.push(path.relative(root,path.join(dir,f)));
    const used = new Set();
    function add(name, kind, members, review=false) {
      members.forEach(f=>used.add(f));
      games.push({name,kind,review,files:members.map(f=>path.relative(root,path.join(dir,f)))});
    }
    const exes = files.filter(f=>/\.exe$/i.test(f));
    const bins = files.filter(f=>/\.bin$/i.test(f));
    const setups = exes.filter(f=>/^(setup|install)/i.test(f));
    if (bins.length && setups.length) {
      add(path.basename(dir),'Installation Windows',[...setups,...bins],true);
    }
    const remaining = exes.filter(f=>!used.has(f));
    if (remaining.length && dir!==root && !setups.length && !files.some(f=>/\.(rar|zip|7z|iso|msi|dmg|appimage)$/i.test(f))) {
      add(path.basename(dir),'Dossier portable',await require('./tree.cjs').tree(dir),true);
      for(const f of games.at(-1).files)if(path.dirname(f)!==path.relative(root,dir))inventory.push(f);
      games.at(-1).prefix=path.relative(root,dir).split(path.sep).length;
      // The directory is the package boundary. Never treat nested tools as games.
      return;
    }
    for (const file of files) {
      if (used.has(file)) continue;
      const match = file.match(/^(.*)\.part\d+\.rar$/i);
      if (match) {
        const parts = files.filter(f=>f.match(/^(.*)\.part\d+\.rar$/i)?.[1]===match[1]);
        add(match[1],'RAR multivolume',parts,true);
        continue;
      }
      const ext = path.extname(file).slice(1).toLowerCase();
      if (core.TYPES.has(ext) || ['dmg','msi','appimage','nes','snes','sfc','gb','gbc','gba','n64','z64','nds','3ds','chd','rvz','wbfs','cso','xci','nsp','rom'].includes(ext))
        add(core.cleanTitle(path.parse(file).name)||file,ext.toUpperCase(),[file]);
    }
    for (const entry of entries)
      if (entry.isDirectory() && !entry.name.startsWith('.')) await visit(path.join(dir,entry.name));
  }
  await visit(root);
  const {metadata,identify}=require('./identity.cjs');
  identify(root,games,await metadata(root,inventory));
  return games;
}
module.exports={scan};
