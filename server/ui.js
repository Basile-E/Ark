const el=id=>document.getElementById(id);
let busy=false,games=[];
function node(tag,text){const n=document.createElement(tag);n.textContent=text;return n}
let review=false,limit=100;
const visible=g=>!g.hidden;
const files=explorer(el('games'),id=>window.server.run('browse',id));
el('everything').onclick=()=>{review='all';el('query').value='';show()};
function show(){
  el('everything').classList.toggle('selected',review==='all');
  const q=el('query').value.toLowerCase();
  const matches=games.filter(g=>(review==='hidden'?g.hidden:!g.hidden&&g.uncertain===review)&&[g.name,g.executable,g.source,g.archiveExe].some(s=>s?.toLowerCase().includes(q)));
  el('found').textContent='Détectés ('+games.filter(g=>visible(g)&&!g.uncertain).length+')';
  el('review').textContent='À vérifier ('+games.filter(g=>visible(g)&&g.uncertain).length+')';
  el('found').classList.toggle('selected',!review);
  el('review').classList.toggle('selected',review===true);
  el('hidden').textContent='Masqués ('+games.filter(g=>g.hidden).length+')';
  el('hidden').classList.toggle('selected',review==='hidden');
  if(review==='all')return files(q);
  el('games').replaceChildren();
  if(!matches.length)el('games').append(node('p',review?'Aucun élément en attente.':'Aucun jeu reconnu ici. Consulte les fichiers à vérifier.'));
  for(const g of matches.slice(0,limit)){
    const row=node('article',''),info=node('span','');
    const line=node('code',g.executable||g.source);
    info.append(node('b',g.name),node('p',g.kind+' · '+g.members.length+' fichier(s)'+(g.shared?' · Partagé':'')),line);
    if(g.externalIds?.wikidata)info.append(node('p',[g.externalIds.wikidata,g.externalIds.igdb&&'IGDB · '+g.externalIds.igdb,g.externalIds.igdbId].filter(Boolean).join(' · ')));
    if(g.reason)info.append(node('p',g.reason));
    if(g.archiveExe)info.append(node('small','Dans l’archive · '+g.archiveExe));
    const copy=node('button','Copier le chemin');
    copy.onclick=async()=>{await navigator.clipboard.writeText(line.textContent);copy.textContent='Copié'};
    const modify=node('button',g.uncertain?'Identifier':'Modifier');
    modify.onclick=()=>{
      el('title').value=g.name;
      el('exe').replaceChildren();
      for(const path of g.choices){
        const option=node('option',path);
        option.value=path;
        option.selected=path===g.executable;
        el('exe').append(option);
      }
      el('exeField').hidden=!g.choices.length;
      el('source').textContent=g.executable||g.source;
      el('submit').onclick=()=>{
        if(!el('title').value.trim())return;
        el('editor').close();
        review=false;
        run('edit',{id:g.id,name:el('title').value,exe:el('exe').value});
      };
      el('editor').showModal();
    };
    const hide=node('button',g.hidden?'Restaurer':'Masquer');
    hide.onclick=()=>{if(!g.shared||confirm('Masquer ce jeu et arrêter son partage ?'))run('hide',g.id)};
    row.append(info,copy);
    if(!g.hidden)row.append(modify);
    if(g.pinned){
      const reset=node('button','Détection automatique');
      reset.onclick=()=>run('unpin',g.id);
      row.append(reset);
    }
    row.append(hide);
    if(!g.hidden){
      const toggle=node('button',g.shared?'Ne plus partager':'Partager');
      toggle.onclick=()=>{
        if(g.shared||confirm('Partager les '+g.members.length+' fichiers avec les détenteurs de la clé ?\n'+g.members.join('\n')))run('share',g.id);
      };
      row.append(toggle);
    }
    for(const b of row.querySelectorAll('button'))b.disabled=busy;
    el('games').append(row);
  }
  if(matches.length>limit){
    const more=node('button','Afficher la suite');
    more.onclick=()=>{limit+=100;show()};
    el('games').append(more);
  }
}
el('found').onclick=()=>{review=false;limit=100;show()};
el('review').onclick=()=>{review=true;limit=100;show()};
el('hidden').onclick=()=>{review='hidden';limit=100;show()};
el('cancel').onclick=()=>el('editor').close();
async function run(action,value){
  busy=true;el('status').textContent=action==='share'?'Préparation du partage…':'Mise à jour…';
  document.querySelectorAll('button').forEach(b=>b.disabled=true);
  try{
    const s=await window.server.run(action,value);
    el('status').textContent=action==='copy'?'Clé copiée':s.lan?'● Réseau activé':'● Sur ce PC uniquement';
    el('total').textContent=s.games.filter(g=>visible(g)&&!g.uncertain).length+' jeux';
    el('counts').textContent=s.games.filter(g=>visible(g)&&g.uncertain).length+' à vérifier · '+s.games.filter(g=>g.shared).length+' téléchargeables';
    el('lan').textContent=s.lan?'Désactiver le réseau':'Activer le réseau local';
    el('urls').replaceChildren(...s.urls.map((u,i)=>node('code',u+(i?'  ·  Réseau possible':'  ·  Ce PC uniquement'))));
    el('errors').textContent=s.errors.join('\n');
    el('folders').replaceChildren();
    if(!s.folders.length)el('folders').append(node('p','Ajoute un dossier de jeux pour commencer. Les fichiers restent à leur emplacement.'));
    for(const f of s.folders){
      const row=node('article',''),remove=node('button','Retirer du catalogue');
      remove.onclick=()=>run('remove',f);
      const enabled=s.automatic.includes(f);
      const toggle=node('button',enabled?'Revenir au partage manuel':'Tout partager');
      toggle.classList.toggle('selected',enabled);
      toggle.onclick=()=>{
        if(enabled||confirm('Rendre téléchargeables tous les fichiers indexés de cette bibliothèque, y compris les sous-dossiers, fichiers inconnus et les prochains ajouts ? Les éléments masqués restent exclus. Toute personne ayant la clé peut télécharger les paquets.\n'+f))run('automatic',f);
      };
      const label=node('span',f);
      label.append(node('code',enabled?'Partage automatique':'Partage manuel'));
      const receiving=s.inbox===f;
      const receive=node('button',receiving?'Désactiver la réception':'Recevoir ici');
      receive.classList.toggle('selected',receiving);
      receive.onclick=()=>{
        if(receiving||confirm('Autoriser toute personne ayant la clé à déposer des fichiers et dossiers dans cette bibliothèque ? Une seule bibliothèque peut recevoir des jeux. Utilise uniquement un réseau privé de confiance. Si Tout partager est actif, les dépôts seront aussi téléchargeables.\n'+f))run('inbox',f);
      };
      row.append(label,toggle,receive,remove);el('folders').append(row);
    }
    if(action==='database')el('status').textContent=s.requested?s.linked+' / '+s.requested+' identifiants reliés à Wikidata':'Aucun nouvel identifiant Steam ou GOG à relier';
    games=s.games;show();window.server.ready();
  }catch(e){el('errors').textContent=e.message;el('status').textContent='Erreur'}
  finally{busy=false;document.querySelectorAll('button').forEach(b=>b.disabled=false)}
}
for(const a of ['pin','add','scan','lan','copy','rotate'])el(a).onclick=()=>run(a);
el('database').onclick=()=>{
  if(confirm('Envoyer les identifiants Steam et GOG détectés à Wikidata pour trouver les fiches IGDB ? Les liens seront conservés sur Ark Server et partagés avec les clients.'))run('database');
};
el('query').oninput=show;
run('scan');
window.server.uploaded(()=>run('state'));
el('update').onclick=()=>el('updates').showModal();
el('dismiss').onclick=()=>el('updates').close();
el('page').onclick=()=>window.server.page();
el('offline').onclick=()=>{el('updates').close();run('update')};
window.server.progress(n=>{el('notice').textContent=n==='extract'?'SHA-256 vérifié. Extraction…':'Téléchargement · '+n+' %'});
el('online').onclick=async()=>{
  el('notice').textContent='Vérification sur GitHub…';
  el('online').disabled=el('offline').disabled=true;
  try{el('notice').textContent=await window.server.online()}
  catch(e){el('notice').textContent=e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/,'')}
  finally{el('online').disabled=el('offline').disabled=false}
};
