const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {scan}=require('./catalog.cjs');
test('13 fichiers, 9 paquets, sans perte de BIN ni séparation des volumes',async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'hub-'));
  t.after(()=>fs.rm(dir,{recursive:true}));
  const inputs=['Portable/game.exe','Portable/config.exe','Portable/data.dat','Setup/setup.exe','Setup/setup-1.bin','Split/a.part1.rar','Split/a.part2.rar','Mac/a.dmg','Linux/a.AppImage','Solo/a.zip','Solo/b.7z','Solo/c.iso','Windows/a.msi'];
  for(const file of inputs){
    await fs.mkdir(path.dirname(path.join(dir,file)),{recursive:true});
    await fs.writeFile(path.join(dir,file),'test');
  }
  const games=await scan(dir);
  assert.equal(games.length,9);
  assert.deepEqual(games.flatMap(g=>g.files).sort(),inputs.map(f=>path.normalize(f)).sort());
  assert.deepEqual(games.filter(g=>g.review).map(g=>g.files.length).sort(),[2,2,3]);
});
