function explorer(container,read,download){
  let trail=[],ticket=0;
  return async function display(query='',next=trail){
    const token=++ticket;
    container.textContent='Chargement…';
    function button(label,fn){
      const b=document.createElement('button');b.textContent=label;
      b.onclick=async()=>{try{await fn()}catch(e){alert(e.message)}};
      return b;
    }
    try{
      const items=await read(next.at(-1)?.id||'');
      if(token!==ticket)return;
      if(!items)throw Error('Dossier indisponible');
      trail=next;
      container.replaceChildren(button('Bibliothèques',()=>display('',[])));
      trail.forEach((dir,i)=>container.append(' / ',button(dir.name,()=>display('',trail.slice(0,i+1)))));
      const list=items.filter(item=>item.name.toLowerCase().includes(query));
      if(!list.length)container.append(document.createElement('p'),query?'Aucun résultat dans ce dossier.':'Aucun fichier visible. Active « Tout partager » sur Ark Server.');
      function page(start){
        for(const item of list.slice(start,start+100)){
          const row=document.createElement('p');
          row.style.overflowWrap='anywhere';
          row.append(item.folder?button('▸ '+item.name,()=>display('',[...trail,item])):item.name);
          if(item.folder)row.append(' · '+item.count+' fichier(s)');
          if(!item.enabled)row.append(' · Partage manuel');
          if(download&&item.enabled&&item.count)row.append(' ',button(item.folder?'Télécharger le dossier':'Télécharger',()=>download(item)));
          container.append(row);
        }
        if(list.length>start+100){
          const more=button('Afficher la suite',()=>{more.remove();page(start+100)});
          container.append(more);
        }
      }
      page(0);
    }catch(e){if(token===ticket)container.replaceChildren(e.message,' ',button('Retour aux bibliothèques',()=>display('',[])))}
  }
}
