// Adapted from Ascendara Navigation and Home, tagoWorks, MIT.
const pages={
  home:['Accueil','#60a5fa','#2563eb','M3 10 12 3 21 10V21H15V14H9V21H3Z'],
  discover:['Découvrir','#a78bfa','#7c3aed','M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6'],
  all:['Bibliothèque','#34d399','#059669','M4 3v18M8 3v18M12 5v16M15 4l5 16'],
  queue:['Téléchargements','#fb923c','#ea580c','M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 7v10M8 13l4 4 4-4'],
  nas:['Ark Server · NAS','#fbbf24','#d97706','M3 3h18v7H3zM3 14h18v7H3zM6 6.5h2M6 17.5h2'],
  local:['Sur cet appareil','#fb7185','#e11d48','M2 4h20v13H2zM12 17v4M7 21h10'],
  emu:['Émulation','#e879f9','#c026d3','M7 6h10q4 0 5 12-1 4-6-2H8q-5 6-6 2Q3 6 7 6M6 11h4m-2-2v4m7-1h.1m2-2h.1'],
  recomp:['Recompilation','#a3e635','#65a30d','M7 6l-6 6 6 6M17 6l6 6-6 6M14 3l-4 18'],
  prefs:['Paramètres','#94a3b8','#475569','M3 7h3m6 0h9M3 17h9m6 0h3M12 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0M18 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0']
};
let spotlight=0;
function setupShell(){
  for(const [id,[name,a,b,path]] of Object.entries(pages)){
    const btn=node('button','');
    btn.dataset.tab=id;btn.setAttribute('aria-label',name);
    btn.style.setProperty('--a',a);btn.style.setProperty('--b',b);
    btn.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
    if(id==='queue'){const count=node('i','');count.id='count';btn.append(count)}
    $('dock').append(btn);
  }
  $('storeFilter').onchange=()=>$('storeFilter').value?discoverStore():$('storeResults').replaceChildren();
  $('brand').onclick=()=>select('home');
  $('openNetwork').onclick=()=>$('settings').click();
  $('stars').onclick=()=>{$('stars').setAttribute('aria-pressed',String(!starred()));render()};
  $('shuffle').onclick=()=>{spotlight++;render()};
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
    for(const btn of $('themes').children)btn.classList.toggle('chosen',btn.dataset.theme===value);
  }
  for(const value of 'light dark midnight cyberpunk sunset forest blue purple emerald rose amber ocean aurora crimson coral lagoon royal-pearl royal-night'.split(' ')){
    const btn=action(value[0].toUpperCase()+value.slice(1).replace('-',' '),()=>theme(value));
    btn.dataset.theme=value;$('themes').append(btn);
  }
  theme(localStorage.getItem('appearance')||'purple',localStorage.getItem('tint'));
  $('tint').oninput=e=>theme(root.dataset.theme,e.target.value);
  for(const id of ['motion','compact']){
    const el=$(id);el.checked=localStorage.getItem(id)!=='off';
    el.onchange=()=>{
      localStorage.setItem(id,el.checked?'on':'off');
      root.classList.toggle('still',!$('motion').checked);
      $('dock').classList.remove('tiny');
    };
    el.onchange();
  }
  window.addEventListener('scroll',()=>$('dock').classList.toggle('tiny',$('compact').checked&&scrollY>84));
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
  const area=$('featured');area.replaceChildren();
  area.hidden=tab!=='home'||!list.length;
  if(area.hidden)return;
  const ranked=[...list].sort((a,b)=>Number(covers.has(gameKey(b)))-Number(covers.has(gameKey(a))));
  for(let i=0;i<Math.min(list.length,3);i++){
    const g=ranked[(spotlight+i)%list.length],cap=node('div','','caption'),card=action('',()=>details(g));
    card.dataset.key=gameKey(g);
    if(!i)cap.append(node('b',groupOf(g).favorite?'★ Favori':'À la une'));
    cap.append(node('span',g.name),node('small',covers.get(gameKey(g))?.genres||state(g)));
    card.append(art(g),cap);area.append(card);
  }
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
  panel.replaceChildren(node('p','Chargement de la sélection Steam…'));
  filter.disabled=true;
  try{
    const games=await api.discover(filter.value);
    panel.replaceChildren();
    for(const g of games){
      const card=action('',()=>api.store(g.id),'card');
      const cover=node('div','','art'),caption=node('div','','caption');
      if(g.image){const img=node('img','');img.src=g.image;cover.append(img)}
      caption.append(node('span',g.name),node('small','Voir sur Steam ↗'));
      card.append(cover,caption);panel.append(card);
    }
    if(!games.length)panel.append(node('p','Aucun jeu dans cette sélection.'));
  }catch(e){panel.replaceChildren(node('p',msg(e)))}
  finally{filter.disabled=false}
}
