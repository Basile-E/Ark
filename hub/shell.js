function drawDock(){
  ascendara.dock(tab,select,queue.jobs.filter(j=>j.state!=='Terminé').length);
}
async function launch(g){
  try{await api.play(local.findIndex(x=>x.root===g.root));await refresh()}
  catch(e){alert(msg(e))}
}
function viewGame(g,index){
  const m=covers.get(gameKey(g));
  return {key:(g.id||g.root||gameKey(g))+'-'+index,game:g.name,image:m?.image,
    favorite:groupOf(g).favorite,online:!!g.shared,status:state(g)+' · '+(g.kind||'Windows'),
    category:m?.genres?.split(' · ')||[state(g),g.kind].filter(Boolean),
    lastPlayed:g.exe&&g.lastPlayed,open:()=>details(g),play:()=>launch(g)};
}
function setupShell(){
  ascendara.quick(select);
  $('storeFilter').onchange=()=>$('storeFilter').value?discoverStore():ascendara.cards('storeResults',[]);
  $('brand').onclick=()=>select('home');
  $('openNetwork').onclick=()=>$('settings').click();
  $('stars').onclick=()=>{$('stars').setAttribute('aria-pressed',String(!starred()));render()};
  $('shuffle').onclick=()=>{select('discover');$('search').focus()};
  $('sort').onchange=$('genre').onchange=render;
  const root=document.documentElement;
  function theme(value,color){
    root.dataset.theme=value;
    localStorage.setItem('appearance',value);
    root.style.removeProperty('--color-primary');
    root.style.colorScheme=['dark','midnight','cyberpunk','sunset','forest','ocean','aurora','crimson','royal-night'].includes(value)?'dark':'light';
    if(color){
      root.style.setProperty('--color-primary',color.slice(1).match(/../g).map(v=>parseInt(v,16)).join(' '));
      localStorage.setItem('tint',color);
    }else localStorage.removeItem('tint');
    const rgb=getComputedStyle(root).getPropertyValue('--color-primary').trim().split(/\s+/).map(Number);
    $('tint').value='#'+rgb.map(v=>v.toString(16).padStart(2,'0')).join('');
    root.style.setProperty('--on',rgb[0]*.299+rgb[1]*.587+rgb[2]*.114>152?'#111324':'white');
    ascendara.themes('light dark midnight cyberpunk sunset forest blue purple emerald rose amber ocean aurora crimson coral lagoon royal-pearl royal-night'.split(' '),value,theme);
  }
  theme(localStorage.getItem('appearance')||'purple',localStorage.getItem('tint'));
  $('tint').oninput=e=>theme(root.dataset.theme,e.target.value);
  for(const id of ['motion','compact']){
    const el=$(id);el.checked=localStorage.getItem(id)!=='off';
    el.onchange=()=>{
      localStorage.setItem(id,el.checked?'on':'off');
      root.classList.toggle('still',!$('motion').checked);
      drawDock();
    };
    el.onchange();
  }
  window.addEventListener('keydown',e=>{
    if((e.ctrlKey||e.metaKey)&&e.key==='k'&&!document.querySelector('dialog[open]')){e.preventDefault();select('discover');$('search').focus()}
  });
  const duo=node('div','');
  duo.append($('start'),$('browse'));$('intro').append(duo);
  setInterval(async()=>{
    if(!host||tab!=='queue'||document.hidden)return;
    try{const data=await api.command('progress');if(!data.message.startsWith('Aucun'))$('serverJob').textContent=data.message}catch{}
  },2500);
  $('direct').onsubmit=async e=>{
    e.preventDefault();
    const button=e.target.querySelector('button');button.disabled=true;
    $('serverJob').textContent='Demande de confirmation sur Ark Server…';
    try{
      const data=await api.command('direct',{url:$('source').value});
      $('serverJob').textContent=data.message;$('source').value='';
    }catch(err){$('serverJob').textContent=msg(err)}
    finally{button.disabled=false}
  };
  let syncing=false;
  async function synchronize(quiet=false){
    if(syncing)return;
    if(!host)return $('network').showModal();
    try{
      if(locked())throw Error('Termine les transferts avant la synchronisation.');
      syncing=true;
      const previous=host;
      const data=await api.command('sync');
      if(!host||host!==previous)return;
      remote=data.games;
      if(quiet&&document.querySelector('dialog[open]'))return;
      if(!quiet)$('status').textContent='Catalogue synchronisé · '+remote.length+' titres';
      render();populate();
    }catch(e){if(!quiet)$('status').textContent=msg(e)}
    finally{syncing=false}
  }
  $('sync').onclick=()=>synchronize();
  window.addEventListener('focus',()=>{
    if(host&&!locked()&&!document.querySelector('dialog[open]'))synchronize(true);
  });
}
function starred(){return $('stars').getAttribute('aria-pressed')==='true'}
function groupOf(g){
  const setting=g.organize||JSON.parse(localStorage.getItem('group:'+gameKey(g))||'{}');
  return {favorite:!!setting.favorite,section:setting.section||(/^(nes|snes|sfc|gbc?|gba|n64|z64|nds|3ds|chd|rvz|wbfs|cso|xci|nsp|rom)$/i.test(g.kind)?'emu':'games')};
}
function organize(g,d){
  const prefs=groupOf(g);
  async function change(patch){
    const value={...prefs,...patch};
    if(host&&g.id&&remote.some(r=>r.id===g.id)){
      await api.command('organize',{id:g.id,...value});
      for(const entry of [...local,...remote])if(entry.id===g.id)entry.organize=value;
    }
    g.organize=value;localStorage.setItem('group:'+gameKey(g),JSON.stringify(value));
    render();if(current===g&&d.open)details(g);
  }
  const section=node('select','');section.setAttribute('aria-label','Section du jeu');
  for(const [key,name] of [['games','Jeux'],['emu','Émulation'],['recomp','Recompilation']])section.add(new Option(name,key));
  section.value=prefs.section;
  section.onchange=async()=>{try{await change({section:section.value})}catch(e){section.value=prefs.section;alert(msg(e))}};
  d.append(action(prefs.favorite?'★ Retirer des favoris':'☆ Favori',()=>change({favorite:!prefs.favorite})),section);
}
function feature(list){
  const hide=tab!=='home'||!list.length;
  $('featured').hidden=hide;
  const ranked=hide?[]:[...list].sort((a,b)=>Number(covers.has(gameKey(b)))-Number(covers.has(gameKey(a))));
  ascendara.home(ranked.map(viewGame));
}
function filterView(list,q){
  const genres=g=>(covers.get(gameKey(g))?.genres||'').split(' · ').filter(Boolean);
  const genre=$('genre'),previous=genre.value;
  genre.length=1;
  for(const label of [...new Set(list.flatMap(genres))].sort())genre.add(new Option(label,label));
  genre.value=previous;if(genre.selectedIndex<0)genre.selectedIndex=0;
  genre.hidden=genre.length===1;
  const nasIds=new Set(remote.map(g=>g.id));
  const shown=list.filter(g=>
    (tab!=='all'||!!g.review===(category==='review'))&&
    (tab!=='nas'||nasIds.has(g.id))&&
    (tab!=='local'||g.root||!g.id)&&
    (!['emu','recomp'].includes(tab)||groupOf(g).section===tab)&&
    (!starred()||groupOf(g).favorite)&&
    (!genre.selectedIndex||genres(g).includes(genre.value))&&
    (!$('filter').selectedIndex||state(g)===$('filter').value)&&
    [g.name,covers.get(gameKey(g))?.title,...genres(g)].some(v=>v?.toLowerCase().includes(q)));
  if($('sort').selectedIndex===1)shown.sort((a,b)=>a.name.localeCompare(b.name,'fr'));
  if($('sort').selectedIndex===2)shown.sort((a,b)=>Number(groupOf(b).favorite)-Number(groupOf(a).favorite));
  const help={emu:'Classe une ROM dans Émulation depuis sa fiche. Les formats reconnus sont regroupés ici.',recomp:'Regroupe les versions recompilées de tes jeux en choisissant Recompilation sur leur fiche.',nas:host?'Jeux de '+host+' · Ouvre Tout pour parcourir les fichiers.':'Connecte ton Ark Server pour accéder au NAS.',discover:'Explore les titres détectés sur tes appareils et ton serveur. Recherche par nom ou par genre.'}[tab];
  $('sectionHelp').hidden=!help;$('sectionHelp').textContent=help||'';
  feature(shown);
  $('shuffle').hidden=tab!=='home'||shown.length<2;
  $('subtitle').textContent=tab==='home'&&list.length?'Ta collection':'';
  return shown;
}

async function discoverStore(){
  const filter=$('storeFilter'),panel=$('storeResults');
  ascendara.cards('storeResults',[],'Chargement de la sélection Steam…');
  filter.disabled=true;
  try{
    const games=await api.discover(filter.value);
    ascendara.cards('storeResults',games.map(g=>({
      key:g.id,game:g.name,image:g.image,status:'Voir sur Steam ↗',open:()=>api.store(g.id)
    })),'Aucun jeu dans cette sélection.');
  }catch(e){ascendara.cards('storeResults',[],msg(e))}
  finally{filter.disabled=false}
}
