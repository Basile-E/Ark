const path=require('node:path');
const {createHash}=require('node:crypto');
const hash=(dir,rel)=>createHash('sha256').update(JSON.stringify(['raw',dir,rel])).digest('hex');

// IDs are derived only from scanned paths. The API accepts no filesystem paths.
function library(snapshots,index,allowed,folders){
  const tree=new Map(),packages=new Map();
  const roots=[];
  for(const [dir,files] of snapshots){
    const enabled=folders.includes(dir);
    const excluded=new Set();
    for(const entry of index.values()){
      if(entry.dir===dir&&enabled&&!allowed(entry))for(const rel of entry.files)excluded.add(rel);
    }
    const root={name:path.basename(dir)||'Bibliothèque',dir,rel:'',folder:true,children:new Map(),id:hash(dir,''),enabled,count:0};
    roots.push(root);tree.set(root.id,root);
    for(const rel of files){
      if(excluded.has(rel))continue;
      let current=root;
      const parts=rel.split(path.sep);
      for(const [i,name] of parts.entries()){
        current.count++;
        if(!current.children.has(name)){
          const childPath=path.join(current.rel,name);
          const folder=i<parts.length-1;
          const child={name,dir,rel:childPath,folder,id:hash(dir,childPath),enabled,count:folder?0:1};
          if(folder)child.children=new Map();
          current.children.set(name,child);tree.set(child.id,child);
        }
        current=current.children.get(name);
      }
    }
  }
  function browse(id='',admin=false){
    const parent=id?tree.get(id):null;
    if(id&&(!parent?.folder||(!admin&&!parent.enabled)))return null;
    const children=parent?[...parent.children.values()]:roots;
    return children.filter(n=>admin||n.enabled).map(({id,name,folder,count,enabled})=>({id,name,folder,count,enabled}))
      .sort((a,b)=>Number(b.folder)-Number(a.folder)||a.name.localeCompare(b.name,'fr',{numeric:true}));
  }
  function prepare(id){
    if(packages.has(id))return packages.get(id);
    const item=tree.get(id);
    if(!item?.enabled||!item.count)return null;
    const files=[];
    function append(node){
      if(!node.folder)files.push(node.rel);
      else for(const child of node.children.values())append(child);
    }
    append(item);
    const prefix=item.rel?item.rel.split(path.sep).length-1:0;
    const entry={id,dir:item.dir,raw:true,files,prefix,kind:'Fichiers'};
    packages.set(id,entry);
    return entry;
  }
  return {browse,prepare,packages};
}
module.exports={library};
