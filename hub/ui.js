const $=id=>document.getElementById(id),api=window.hub;
const node=(tag,text,cls='')=>{const el=document.createElement(tag);el.className=cls;el.textContent=text;return el};
const msg=e=>e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/,'');
function action(text,fn,cls=''){
  const b=node('button',text,cls);
  b.onclick=async()=>{b.disabled=true;try{await fn()}catch(e){alert(msg(e))}finally{b.disabled=false}};
  return b;
}
let local=[],remote=[],scanned=[],tab='all',destination,host='',current=null;
const gameKey=g=>g.arkGameId||g.id||g.root||g.name;
const covers=new Map(),looked=new Set();
const queue=new Transfers(async job=>{
  const result=await api.download(job.id,job.unzip,job.dest.token);
  if(result)await refresh();
  return result;
},drawQueue);
function all(){
  const ids=new Set(local.map(g=>g.id).filter(Boolean));
  const known=new Map(remote.map(g=>[g.id,g]));
  for(const g of local){
    const match=known.get(g.id);
    if(match?.arkGameId&&(!g.arkGameId||g.arkGameId===match.arkGameId)){
      g.organize=match.organize;g.arkGameId=match.arkGameId;g.externalIds=match.externalIds;
    }
  }
  return [...local,...remote.filter(g=>!ids.has(g.id)),...scanned];
}
function state(g){return g.root?(g.exe?'Installé':'Téléchargé'):g.shared?'Disponible':g.id?'Catalogue':'Détecté'}
function art(g){
  const n=node('div','','art'),m=covers.get(gameKey(g));
  if(m?.image){const img=node('img','');img.alt='';img.src=m.image;n.append(img)}
  else{
    const hue=Array.from(g.name).reduce((a,c)=>(a*31+c.codePointAt(0))%360,180);
    n.style.background='linear-gradient(130deg,hsl('+hue+' 47% 36%),hsl('+((hue+55)%360)+' 55% 18%))';
    n.textContent=g.name.split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase();
  }
  return n;
}
let category='detected';
const files=explorer($('explorer'),id=>api.browse(id),async item=>{
  if(!destination&&!await pick())return;
  queue.add({id:item.id,name:item.name,unzip:false,dest:destination});
  $('status').textContent=item.name+' · Ajouté aux transferts';
});
for(const button of $('categories').children)button.onclick=()=>{
  category=button.id;$('search').value='';$('filter').selectedIndex=0;render();
};
function render(){
  const raw=['all','nas'].includes(tab)&&category==='everything';
  $('categories').hidden=!['all','nas'].includes(tab)||(!host&&tab==='nas');
  for(const button of $('categories').children)button.classList.toggle('accent',button.id===category);
  $('explorer').hidden=!raw;
  $('filter').parentElement.style.display=raw?'none':'';
  $('search').placeholder=raw?'Rechercher dans ce dossier':'Rechercher un jeu';
  $('grid').replaceChildren();
  $('featured').hidden=$('sectionHelp').hidden=$('shuffle').hidden=true;$('subtitle').textContent='';
  if(raw){$('intro').hidden=true;return files($('search').value.toLowerCase())}
  const q=$('search').value.toLowerCase(),list=all();
  const shown=filterView(list,q);
  $('total').textContent=shown.length+' jeu'+(shown.length===1?'':'s');
  $('intro').hidden=!!list.length||!!host||!['home','nas','all','local'].includes(tab);
  $('filter').parentElement.style.display=list.length?'':'none';
  const grid=$('grid');grid.replaceChildren();
  if(!shown.length&&$('intro').hidden&&tab!=='discover')grid.append(node('p','Aucun résultat dans cette vue.'));
  for(const g of shown){
    const card=action('',()=>details(g),'card'),cap=node('div','','caption');
    if(groupOf(g).favorite)cap.append(node('b','★'));
    card.title=g.name;card.dataset.title=g.name;card.dataset.key=gameKey(g);
    cap.append(node('span',g.name),node('small',state(g)+'  ·  '+(g.kind||'Windows')+(g.review?' · À vérifier':'')));
    card.append(art(g),cap);grid.append(card);
  }
}
function select(view){
  tab=view;scrollTo(0,0);
  $('store').hidden=view!=='discover';
  $('heading').hidden=view==='home';
  $('prefs').hidden=view!=='prefs';
  $('stars').setAttribute('aria-pressed','false');
  $('genre').selectedIndex=0;category='detected';
  const page=$(view==='prefs'?'prefs':view==='queue'?'queue':'shelf');
  page.classList.remove('fade-in');void page.offsetWidth;page.classList.add('fade-in');
  document.querySelectorAll('[data-tab]').forEach(b=>{b.classList.toggle('active',b.dataset.tab===tab);if(b.dataset.tab===tab)$('heading').textContent=pages[tab][0]});
  $('queue').hidden=tab!=='queue';$('shelf').hidden=$('search').hidden=['prefs','queue'].includes(tab);
  $('filter').selectedIndex=0;$('search').value='';render();drawQueue();
}
async function refresh(init=false){
  const data=await api.list();local=data.games;
  if(init&&data.address){
    $('address').value=data.address;$('remember').checked=true;
    if(data.stored)$('key').placeholder='Clé mémorisée';
  }
  render();populate();
}
let running=false,again=false;
async function populate(){
  if(running){again=true;return}
  running=true;
  try{
    do{
      again=false;
      const games=[...new Map(all().map(g=>[gameKey(g),g])).values()];
      games.sort((a,b)=>Number(!!b.externalIds?.steam)-Number(!!a.externalIds?.steam));
      for(const mode of ['cache','auto']){
        if(mode==='auto'&&!$('auto').checked)break;
        let next=0;
        async function worker(){
          while(next<games.length){
            if(mode==='auto'&&!$('auto').checked)return;
            const g=games[next++],key=gameKey(g);
            if(covers.has(key)||looked.has(mode+key))continue;
            looked.add(mode+key);
            try{
              const m=await api.meta(g.name,mode,g.externalIds?.steam,key);
              if(m&&!covers.has(key)&&!looked.has('clear'+key)){
                covers.set(key,m);
                for(const el of document.querySelectorAll('.card,#featured button'))if(el.dataset.key===key)el.querySelector('.art').replaceWith(art(g));
                if($('detail').open&&current&&gameKey(current)===key&&!$('detail').querySelector('input[placeholder]')?.value)details(current);
              }
            }catch(e){looked.delete(mode+key);$('status').textContent='Fiche indisponible pour '+g.name+' · '+msg(e)}
          }
        }
        await Promise.all(Array.from({length:mode==='auto'?3:6},worker));
      }
    }while(again);
  }finally{running=false;if(!['queue','prefs'].includes(tab)&&category!=='everything')render()}
}
$('auto').checked=localStorage.getItem('auto')==='yes';
$('auto').onchange=()=>{
  if($('auto').checked&&!confirm('Charger les fiches via les identifiants Steam et rechercher par titre les jeux sans identifiant Steam ? Les résultats sont conservés sur cet appareil.'))$('auto').checked=false;
  localStorage.setItem('auto',$('auto').checked?'yes':'no');populate();
};
async function pick(){
  const dest=await api.destination();
  if(dest)destination=dest;
  drawQueue();return dest;
}
function details(g){
  current=g;
  const d=$('detail'),m=covers.get(gameKey(g));
  d.replaceChildren(action('Fermer',()=>d.close(),'x'),node('small',state(g).toUpperCase()+'  /  '+(g.kind||'Windows')),art(g),node('h2',m?.title||g.name));
  organize(g,d);
  if(m)d.append(node('p',[m.developer,m.date,m.genres].filter(Boolean).join(' · ')),node('p',m.description));
  d.append(node('p',g.root||g.files?.join('\n')||''));
  if(g.review)d.append(node('p','Regroupement à vérifier dans le dossier source.'));
  if(g.root){
    if(g.exe)d.append(action('Jouer',()=>api.play(local.findIndex(x=>x.root===g.root)),'accent'),node('p',g.exe));
    d.append(action('Ouvrir le dossier',()=>api.manage(g.root,'open')),action('Associer un EXE',async()=>{
      await api.manage(g.root,'select');await refresh();details(local.find(l=>l.root===g.root));
    }),action('Retirer de la liste',async()=>{
      if(confirm('Retirer ce jeu de la liste locale ? Les fichiers resteront sur le disque.')){
        await api.manage(g.root,'remove');d.close();await refresh();
      }
    }));
  }else if(g.shared){
    const zip=node('input','');zip.type='checkbox';
    if(['ZIP','7Z','RAR','RAR multivolume'].includes(g.kind)){
      const label=node('label','');label.append(zip,g.kind==='ZIP'?' Extraire le ZIP':' Extraire avec 7-Zip installé');d.append(label,node('br',''));
    }
    const label=node('p',destination?.path||'Tu choisiras le dossier avant le premier transfert.');
    d.append(label,action('Ajouter aux transferts',async()=>{
      if(!destination&&!await pick())return;
      queue.add({id:g.id,name:g.name,unzip:zip.checked,dest:destination});
      d.close();$('status').textContent=g.name+' · ajouté aux transferts';
    },'accent'),action('Changer le dossier',async()=>{if(await pick())label.textContent=destination.path}));
  }else if(g.id)d.append(node('p','Active le partage sur le serveur puis recharge le catalogue.'));
  d.append(node('hr',''));
  const input=node('input','');input.placeholder='ID Steam (facultatif)';input.value=m?.id||g.externalIds?.steam||'';
  if(g.arkGameId){
    const storage='database:'+g.arkGameId;
    const saved=JSON.parse(localStorage.getItem(storage)||'null');
    const ids={...g.externalIds};
    if(saved){
      delete ids.igdbId;
      Object.assign(ids,saved);
    }
    d.append(node('p','Ark · '+g.arkGameId.slice(4,16)+' · '+Object.entries(ids).map(([k,v])=>k+' '+v).join(' · ')));
    if(ids.igdb)d.append(action('Ouvrir IGDB',()=>api.openIGDB(ids.igdb)));
    const link=node('input','');
    link.placeholder='Lien ou numéro IGDB';
    d.append(link,action('Relier via Wikidata',async()=>{
      const value=link.value.trim();
      const source={steam:g.externalIds?.steam||m?.id,gog:g.externalIds?.gog};
      if(!value&&!source.steam&&!source.gog)throw Error('Indique le lien IGDB ou son numéro.');
      if(!confirm('Rechercher cet identifiant sur Wikidata et conserver la correspondance sur cet appareil ?'))return;
      const match=await api.database(value,source);
      if(!confirm('Associer '+g.name+' à la fiche IGDB « '+match.igdb+' » ?'))return;
      localStorage.setItem(storage,JSON.stringify(match));
      if(current===g&&d.open)details(g);
    }));
    if(saved)d.append(action('Retirer le lien local',()=>{localStorage.removeItem(storage);details(g)}));
  }
  d.append(input,action('Rechercher sur Steam',async()=>{
    if(!input.value&&!confirm('Rechercher le titre « '+g.name+' » sur Steam ?'))return;
    const info=await api.meta(g.name,'manual',input.value.trim(),gameKey(g));
    if(!info)throw Error('Pas de correspondance unique. Indique l’identifiant numérique du jeu sur Steam.');
    looked.delete('clear'+gameKey(g));covers.set(gameKey(g),info);render();details(g);
  }));
  if(m)d.append(action('Retirer la fiche',async()=>{await api.meta(g.name,'clear',null,gameKey(g));covers.delete(gameKey(g));looked.add('clear'+gameKey(g));looked.add('auto'+gameKey(g));render();details(g)}));
  if(!d.open)d.showModal();
}
function drawQueue(){
  $('count').textContent=queue.jobs.filter(j=>j.state!=='Terminé').length||'';
  $('destination').textContent=destination?.path||'Choisis un dossier pour les prochains téléchargements.';
  const jobs=$('jobs');jobs.replaceChildren();
  if(!queue.jobs.length)jobs.append(node('p','Ajoute un jeu partagé depuis sa fiche dans la bibliothèque.'));
  for(const j of queue.jobs){
    const card=node('article','');
    card.append(node('span',j.state),node('h2',j.name),node('p',j.output||j.dest.path));
    if(j.error)card.append(node('p',msg(j.error)));
    if(j===queue.active){
      const bar=node('progress','');bar.max=1;bar.id='bar';
      const info=node('p','Préparation…');info.id='progress';card.append(bar,info,action('Pause',()=>api.pause()));
    }else{
      if(['En pause','Erreur'].includes(j.state))card.append(action('Reprendre',()=>queue.resume(j)));
      card.append(action('Retirer',()=>queue.remove(j)));
    }
    jobs.append(card);
  }
}
api.progress(p=>{
  const bar=$('bar');if(!bar)return;
  bar.value=p.total?p.done/p.total:0;
  $('progress').textContent=p.label+' · '+Math.floor(100*bar.value)+' % · '+(p.done/1048576).toFixed(1)+' / '+(p.total/1048576).toFixed(1)+' Mio · '+(p.speed/1048576).toFixed(1)+' Mio/s';
});
function locked(){return $('send').disabled||queue.jobs.some(j=>j.state!=='Terminé')}
async function connect(test){
  $('probe').disabled=$('connect').disabled=$('forget').disabled=true;
  $('feedback').textContent='Connexion…';
  try{
    const address=$('address').value;
    if(test){$('feedback').textContent=await api.probe(address);return}
    if(locked())throw Error('Termine ou retire les transferts avant de changer de connexion.');
    const data=await api.remote(address,$('key').value,$('remember').checked);
    if($('remember').checked){$('key').value='';$('key').placeholder=(await api.list()).stored?'Clé mémorisée':'Clé du serveur'}
    category='detected';files('',[]);remote=data.games;$('serverJob').textContent='';host=data.folder;
    $('connection').textContent='● '+host;
    $('status').textContent=data.scanning?'Vérification en cours sur le serveur. Recharge ensuite le catalogue.':host+' · '+remote.length+' titres sur le serveur';
    $('network').close();$('feedback').textContent='Catalogue chargé.';select('all');populate();
  }catch(e){$('feedback').textContent=msg(e)}
  finally{$('probe').disabled=$('connect').disabled=$('forget').disabled=false}
}
$('connect').onclick=()=>connect(false);$('probe').onclick=()=>connect(true);
$('settings').onclick=$('start').onclick=()=>$('network').showModal();
$('forget').onclick=async()=>{
  if(locked()){$('feedback').textContent='Retire les transferts en cours avant de déconnecter le serveur.';return}
  await api.forget();$('serverJob').textContent='';host='';category='detected';remote=[];$('key').value=$('address').value='';$('remember').checked=false;
  $('key').placeholder='Clé du serveur';$('connection').textContent='○ Hors connexion';$('feedback').textContent='Connexion oubliée';$('status').textContent='';render();
};
$('choose').onclick=$('browse').onclick=async()=>{
  try{const data=await api.scan();if(!data)return;scanned=data.games;$('status').textContent=data.folder+' · '+scanned.length+' éléments détectés';select('all');populate()}
  catch(e){$('status').textContent=msg(e)}
};
$('import').onclick=async()=>{
  try{if(await api.importGame()){await refresh();select('local')}}
  catch(e){$('status').textContent=msg(e)}
};
$('address').oninput=()=>{$('key').value='';$('key').placeholder='Clé du serveur'};
$('change').onclick=pick;
setupShell();
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>select(b.dataset.tab));
$('search').oninput=$('filter').onchange=render;
select('home');refresh(true);

api.activity((type,value)=>{
  if(type==='update')$('updateInfo').textContent=value==='extract'?'Archive vérifiée · Extraction…':'Mise à jour · '+value+' %';
  if(type==='upload')$('uploadInfo').textContent=value.done===value.total?'Vérification sur le serveur…':'Envoi · '+Math.floor(100*value.done/value.total)+' %';
});
$('update').onclick=async()=>{
  $('update').disabled=true;
  $('updateInfo').textContent='Recherche sur GitHub…';
  try{$('updateInfo').textContent=await api.update()}
  catch(e){$('updateInfo').textContent=msg(e)}
  finally{$('update').disabled=false}
};
$('send').onclick=()=>$(host?'sendDialog':'network').showModal();
$('closeSend').onclick=()=>$('sendDialog').close();
$('cancelUpload').onclick=()=>api.cancelUpload();
for(const id of ['sendFolder','sendFile'])$(id).onclick=async()=>{
  $('sendDialog').close();
  $('send').disabled=true;
  $('cancelUpload').hidden=false;
  $('uploadInfo').textContent='Préparation de l’envoi…';
  try{$('uploadInfo').textContent=await api.upload(id==='sendFolder')}
  catch(e){$('uploadInfo').textContent=msg(e)}
  finally{$('send').disabled=false;$('cancelUpload').hidden=true}
};
