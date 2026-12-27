'use strict'
window.SxCatalog={
 create({address,canPlay,play,request,session,notice,showModal,icon,esc}){
  const $=s=>document.querySelector(s),all=s=>document.querySelectorAll(s)
  const rows=$('#rows'),hero=$('#hero'),modal=$('#modal'),search=$('#searchbar'),query=$('#query')
  const remote=window.SxRemote
  const titles={pelicula:'Películas',serie:'Series',lista:'Mi lista',recientes:'Recién añadidas',pendientes:'Por descubrir',continuar:'Seguir viendo'}
  const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()
  function pretty(s){
   const text=s.replace(/[._]+/g,' ').replace(/\s+/g,' ').trim()
   return text.replace(/[\s(\[-]+(?:2160p|1080[pi]|720p|480p|4k|hdr10?|uhd|bluray|blu-ray|b[dr]rip|webrip|web[- ]?dl|hdtv|x26[45]|h[ ]?26[45]|dual(?: audio)?|Latino)\b.*$/i,'')
    .replace(/(\((?:19|20)\d\d\))\s*(?:dual|latino|castellano).*$/i,'$1').replace(/[\s-]+$/,'').trim()||text
  }
  const showKey=x=>JSON.stringify([x.collectionId||x.collection||'',x.series||x.relatedSeries])
  const showTitle=x=>pretty(x.showTitle||x.series||x.relatedSeries||'')
  const sectionKey=x=>x.section&&x.section!=='Especiales'?'group-'+x.section:String(x.season|| (x.section?0:1))
  const plural=(n,one,many=one+'s')=>n+' '+(n===1?one:many)
  const year=x=>Number.isInteger(x.year)&&x.year>=1800&&x.year<=2200?String(x.year):''
  function titleOf(x){
   const title=pretty(x.title)
   return year(x)&&!x.series?title.replace(new RegExp('\\s+[(\\[]?'+year(x)+'[)\\]]?$'),'')||title:title
  }
  function episodeTitle(x,short=false){
   const title=titleOf(x).replace(/^T\d+\s*·\s*E\d+\s*/i,'')
   const number=x.episode?'E'+x.episode:''
   const extra=number&&/^episodio\s+\d+$/i.test(title)?'':title
   if(short)return extra||title||'Episodio '+x.episode
   const season=x.section||'T'+(x.season||1)
   return [[season,number].filter(Boolean).join(' '),extra].filter(Boolean).join(' · ')
  }
  const caption=x=>x.series?showTitle(x)+' · '+episodeTitle(x):titleOf(x)
  const kindName=x=>x.kind==='serie'?'Serie':x.kind==='demo'?'Corto':'Película'
  const filmIcon='<path d="M3 10h18v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 10 2 6l18-4 1 4zM7 5l3 3.3M13 3.6l3 3.3"/>'
  const seriesIcon='<rect x="2" y="4" width="20" height="14" rx="2.5"/><path d="M8 21h8"/><path d="m10 8 5 3-5 3z" fill="currentColor" stroke="none"/>'
  function kindBadge(x){
   const type=x.kind==='serie'?'serie':x.kind==='demo'?'corto':'pelicula'
   return '<span class="sx-kind sx-kind-'+type+'"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">'+
    (type==='serie'?seriesIcon:filmIcon)+'</svg>'+kindName(x)+'</span>'
  }
  const genres=x=>[...new Set((Array.isArray(x.genres)&&x.genres.length?x.genres:[x.genre])
   .filter(g=>typeof g==='string'&&g.trim()).map(g=>g.trim()))]
  const genreKey=g=>'genre-'+encodeURIComponent(normalize(g))
  const hasArt=x=>x.poster||x.cover||x.frame
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const hover=matchMedia('(hover: hover) and (pointer: fine)')
  const player=$('#player')
  const star='<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="m12 1.4 3.2 6.8 7.6 1-5.5 5.4 1.3 7.5-6.6-3.6-6.6 3.6 1.3-7.5-5.5-5.4 7.6-1Z"/></svg>'
  const duration=x=>x.sourceDuration||x.duration||0
  const time=s=>s>=3600?Math.floor(s/3600)+' h'+(Math.floor(s/60%60)?' '+Math.floor(s/60%60)+' min':''):s>=60?Math.floor(s/60)+' min':Math.ceil(s)+' s'
  const compare=(a,b)=>a.title.localeCompare(b.title,'es',{numeric:true,sensitivity:'base'})
  const progress=x=>x.at>0&&duration(x)>0?Math.min(100,100*x.at/duration(x)):0
  const infoIcon='<svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="9.5"/><path d="M12 11v5.5M12 7.4v.2"/></svg>'
  let items=[],feature=[],slide=0,page='inicio',order='recent',byId=new Map(),shows=new Map(),groups=new Map()
  let openInfo=null,openSeries=null,observer,touch,hoverTimer,preview
  let rotateTimer,paused=false,pointing=false,onScreen=true,genre='',ratingsChanged=false
  let searchIndex=new Map()
  const folders=new Map(),roots=[]
  const seasons=new Map(),selected=new Map(),sagas=new Map(),membership=new Map(),related=new Map()
  let flatMovies=false
  function seasonInfo(x){
   const groups=seasons.get(showKey(x))||[]
   const n=groups.filter(g=>g.season).length
   return n?plural(n,'temporada'):plural(groups.length,'grupo')
  }
  const compareFilms=(a,b)=>a.filmOrder&&b.filmOrder?a.filmOrder-b.filmOrder||compare(a,b):
   (Number(year(a))||9999)-(Number(year(b))||9999)||compare(a,b)
  function organize(reset){
   shows.clear();seasons.clear();sagas.clear();membership.clear();related.clear()
   if(reset){selected.clear();flatMovies=false}
   for(const x of items){
    if(x.kind==='serie'&&x.series){
     const key=showKey(x)
     if(!shows.has(key))shows.set(key,[])
     shows.get(key).push(x)
    }else if(x.kind==='pelicula'&&x.relatedSeries){
     const key=showKey(x)
     if(!related.has(key))related.set(key,[])
     related.get(key).push(x)
    }
   }
   for(const [key,list] of shows){
    const split=new Map()
    for(const x of list){
     const id=sectionKey(x)
     if(!split.has(id))split.set(id,{id,season:+id||0,title:x.section||'Temporada '+id,list:[]})
     split.get(id).list.push(x)
    }
    const parts=[...split.values()].sort((a,b)=>(a.season||Infinity)-(b.season||Infinity)||compare(a,b))
    for(const part of parts)part.list.sort((a,b)=>(a.episode||0)-(b.episode||0)||compare(a,b))
    const films=related.get(key)
    if(films)parts.push({id:'films',season:0,title:'Películas',list:films.sort(compareFilms)})
    seasons.set(key,parts)
    shows.set(key,parts.filter(p=>p.id!=='films').flatMap(p=>p.list))
    if(!parts.some(p=>p.id===selected.get(key))){
     const recent=list.filter(x=>x.at>0).sort((a,b)=>b.updated-a.updated)[0]
     selected.set(key,recent?sectionKey(recent):parts[0].id)
    }
   }
   // Una colección se forma con películas visibles del perfil, nunca con
   // la raíz completa de la biblioteca ni agrupando carpetas por su texto.
   function collect(node){
    const films=node.direct.filter(x=>x.kind==='pelicula')
    for(const child of node.children)films.push(...collect(child))
    if(!node.parent||/^(extras?|bonus|especiales|featurettes?)$/.test(normalize(node.title)))return []
    if(films.length<2)return films
    const first=films[0]
    const title=first.relatedSeries&&films.every(x=>x.relatedSeries===first.relatedSeries)?
     showTitle(first):pretty(node.title)
    const saga={key:node.key,title,all:films.sort(compareFilms)}
    sagas.set(saga.key,saga)
    for(const film of films)membership.set(film.id,saga)
    return []
   }
   for(const root of roots)collect(root)
  }
  const folderIcon='<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M3 6a2 2 0 0 1 2-2h5l2.6 3H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M3 9.5h19"/></svg>'
  const waiting=new Set()
  let inFlight=0

  // Evita generar todas las miniaturas de la biblioteca al entrar o al buscar.
  function fill(){
   if(!canPlay()||$('#player').open)return
   while(waiting.size&&inFlight<3){
    const img=waiting.values().next().value
    waiting.delete(img)
    observer?.unobserve(img)
    if(!img.isConnected)continue
    inFlight++
    const finish=()=>{
     img.onload=img.onerror=null
     if(img.naturalWidth)img.classList.add('loaded')
     else if(img.dataset.alternative&&img.isConnected){
      const [next,...rest]=img.dataset.alternative.split(' ')
      img.dataset.image=next
      img.dataset.alternative=rest.join(' ')
      waiting.add(img)
     }else if(img.closest('.sx-mosaic'))img.parentElement.remove()
     else img.hidden=true
     inFlight--
     fill()
    }
    img.onload=img.onerror=finish
    img.src=address(img.dataset.image)
   }
  }
  function loadBackdrop(img){
   if(!canPlay())return
   img.onload=()=>{
    img.classList.add('loaded')
    const last=img.previousElementSibling
    if(last?.classList.contains('sx-previous'))setTimeout(()=>last.remove(),450)
   }
   img.onerror=()=>{
    const [next,...rest]=(img.dataset.alternative||'').split(' ')
    if(!next){img.previousElementSibling?.remove();img.hidden=true;return}
    img.dataset.alternative=rest.join(' ')
    img.src=address(next)
   }
   img.src=address(img.dataset.image)
  }
  function watch(){
   for(const img of waiting)if(!img.isConnected)waiting.delete(img)
   if('IntersectionObserver' in window){
    observer??=new IntersectionObserver(entries=>{
     for(const {target,isIntersecting} of entries){
      if(isIntersecting&&!target.hasAttribute('src'))waiting.add(target)
      else waiting.delete(target)
     }
     fill()
    },{rootMargin:'120px 40px'})
    observer.disconnect()
   }
   for(const img of all('img[data-image]:not([src])')){
    if(img.dataset.image.startsWith('backdrop/')){
     waiting.delete(img)
     loadBackdrop(img)
    }else if(observer)observer.observe(img)
    else waiting.add(img)
   }
   fill()
  }
  function image(x,wide=false,portrait=false){
   if(!hasArt(x))return ''
   const paths=[]
   if(wide)paths.push('backdrop/'+x.id)
   if(portrait&&x.poster)paths.push('poster/'+x.id)
   if(x.cover||x.frame)paths.push('cover/'+x.id)
   if(!portrait&&x.poster)paths.push('poster/'+x.id)
   if(x.frame)paths.push('scene/'+x.id+'/1')
   const first=paths.shift()
   return '<img alt="" decoding="async" '+(wide?'fetchpriority="high" ':'')+'data-image="'+esc(first)+'"'+
    (paths.length?' data-alternative="'+esc(paths.join(' '))+'"':'')+'>'
  }
  const tone=x=>'--tone:'+([...x.id].reduce((a,c)=>(a*31+c.charCodeAt(0))%360,0))
  const progressLine=x=>progress(x)?'<span class="sx-progress"><i style="width:'+progress(x)+'%"></i></span>':''
  const save=x=>'<button class="sx-save" data-save="'+x.id+'" aria-pressed="'+!!x.saved+'" title="'+(x.saved?'Quitar de mi lista':'Agregar a mi lista')+'" aria-label="'+(x.saved?'Quitar de mi lista':'Agregar a mi lista')+'">'+icon(x.saved?'check':'plus')+'</button>'
  function score(x,full=false){
   if(!(x.rating>0&&x.rating<=10))return ''
   const value=Number(x.rating).toLocaleString('es-BO',{maximumFractionDigits:1,minimumFractionDigits:1})
   const source=x.ratingCount>0?'Sxmedia · '+Number(x.ratingCount)+(x.ratingCount===1?' voto':' votos'):'IMDb vía Cinemeta'
   return '<span class="sx-score" title="'+source+'" aria-label="'+value+' de 10, '+source+'">'+star+value+(full?' <small>'+source+'</small>':'')+'</span>'
  }
  function metadata(x,full=false){
   const tags=genres(x)
   const fields=[year(x),duration(x)?time(duration(x)):'',x.sub?'Subtítulos':'',
    x.watched?'Vista':x.at&&duration(x)?'Quedan '+time(Math.max(0,duration(x)-x.at)):''].filter(Boolean)
   const line=score(x,full)+fields.map(f=>'<span>'+esc(f)+'</span>').join('')
   return '<div class="sx-meta">'+line+'</div>'+(tags.length?'<div class="sx-genres">'+
    tags.slice(0,full?tags.length:3).map(g=>'<button data-page="'+genreKey(g)+'">'+esc(g)+'</button>').join('')+'</div>':'')
  }
  function startButton(x){
   return '<button class="primary" data-play="'+x.id+'">'+icon('play')+(x.at?'Continuar':x.watched?'Volver a ver':'Reproducir')+'</button>'
  }
  function rotation(){
   clearTimeout(rotateTimer)
   if(remote)return
   if(feature.length<2||hero.hidden||!onScreen||paused||pointing||touch||preview||document.hidden||
    reduced.matches||navigator.connection?.saveData||modal.open||player.open||
    hero.contains(document.activeElement)&&document.activeElement.matches(':focus-visible'))return
   rotateTimer=setTimeout(()=>select((slide+1)%feature.length),10000)
  }
  function rotationButton(){
   const b=hero.querySelector('[data-rotate]')
   if(!b)return
   b.hidden=reduced.matches||!!navigator.connection?.saveData
   b.setAttribute('aria-label',paused?'Reanudar destacados':'Pausar destacados')
   b.innerHTML=paused?icon('play'):'<svg aria-hidden="true" viewBox="0 0 20 20" width="20" height="20" fill="currentColor"><path d="M5 4h3v12H5zm7 0h3v12h-3z"/></svg>'
  }
  // En TV el mando elige la portada destacada. Solo se descarga el fondo si el foco se detiene.
  let artTimer
  function spotlight(button){
   if(hero.hidden||!button)return
   const d=button.dataset,folder=d.saga?sagas.get(d.saga):folders.get(d.page)
   const x=byId.get(d.play||d.series)||folder?.all.find(hasArt)||folder?.all[0]
   clearTimeout(artTimer)
   const label=button.closest('.sx-row')?.querySelector('h2')?.textContent
   const title=folder?.title||(x?(d.series?showTitle(x):caption(x)):label)
   const action=folder?'Abrir':d.series?'Ver episodios':x?'Ver ficha':'Ver todo'
   const tag=folder?(d.saga?'Colección':'Carpeta'):x?kindBadge(x):'Catálogo'
   const facts=folder?[plural(folder.all.length,d.saga?'película':'video')]:x?
    [year(x),d.series?seasonInfo(x):duration(x)?time(duration(x)):'',...genres(x).slice(0,2)]:[]
   const info=folder?folder.all.slice(0,5).map(caption).join(' · '):x?.description
   const more=!folder&&!d.series&&x?.at&&duration(x)>x.at?'Quedan '+time(duration(x)-x.at):''
   const previous=hero.querySelector('.tv-still img.loaded:last-child')||hero.querySelector('.tv-still img.loaded')
   hero.innerHTML='<div class="tv-still" style="'+(x?tone(x):'')+'"></div><div class="tv-copy">'+
    '<div class="tv-facts">'+tag+(x&&!folder?score(x):'')+facts.filter(Boolean).map(f=>'<span>'+esc(f)+'</span>').join('')+'</div>'+
    '<h1>'+esc(title||'Sxmedia')+'</h1>'+(info?'<p>'+esc(info)+'</p>':'')+
    '<div class="tv-key"><kbd>OK</kbd>'+action+'<span><kbd>Atrás</kbd> Menú</span>'+(more?'<span>'+esc(more)+'</span>':'')+'</div></div>'
   if(!x||!hasArt(x))return
   const still=hero.firstElementChild
   if(previous){
    still.append(previous)
    const same=previous.dataset.image==='backdrop/'+x.id
    previous.classList.toggle('sx-previous',!same)
    if(same)return
   }
   artTimer=setTimeout(()=>{
    if(!still.isConnected||hero.hidden)return
    still.insertAdjacentHTML('beforeend',image(x,true))
    loadBackdrop(still.lastElementChild)
   },140)
  }
  function featured(animate=false){
   clearTimeout(rotateTimer)
   hero.hidden=!feature.length||page!=='inicio'||!search.hidden
   if(hero.hidden){pointing=false;hero.innerHTML='';return}
   if(remote)return
   const old=animate&&!reduced.matches?hero.querySelector('.sx-backdrop img.loaded:not(.sx-previous)'):null
   const x=feature[slide],title=x.series?showTitle(x):titleOf(x)
   const dots=feature.map((m,i)=>'<button data-slide="'+i+'" aria-label="'+esc(caption(m))+'" aria-pressed="'+(slide===i)+'"></button>').join('')
   hero.innerHTML='<div class="sx-backdrop" style="'+tone(x)+'">'+image(x,true)+'</div>'+
    '<div class="sx-copy"><div class="sx-kicker">'+kindBadge(x)+(x.kind==='demo'?'Destacado':'Destacada')+'</div>'+
    '<h1 class="'+(title.length>34?'compact':title.length>16?'medium':'')+'">'+esc(title)+'</h1>'+metadata(x)+
    (x.description?'<p>'+esc(x.description)+'</p>':x.series?'<p>'+esc(pretty(x.title))+'</p>':'')+
    '<div class="sx-actions">'+startButton(x)+'<button class="secondary" aria-label="Más información" data-info="'+x.id+'">'+infoIcon+'Más información</button>'+save(x)+'</div></div>'+
    (feature.length>1?'<div class="sx-slides"><button class="switch" data-rotate></button><button class="switch" data-step="-1" aria-label="Anterior">'+icon('prev')+'</button>'+dots+'<button class="switch" data-step="1" aria-label="Siguiente">'+icon('next')+'</button></div>':'')
   if(old&&hasArt(x)){old.classList.add('sx-previous');hero.querySelector('.sx-backdrop').prepend(old)}
   rotationButton()
   rotation()
  }
  // El árbol se forma exclusivamente con los títulos del perfil actual.
  function buildFolders(){
   roots.length=0
   folders.clear()
   const fallback=new Map()
   for(const x of items){
    if(!x.collection||x.kind==='demo')continue
    if(!fallback.has(x.collection))fallback.set(x.collection,x.id)
    const chain=[{id:x.collectionId||fallback.get(x.collection),name:x.collection},...(x.folders||[])]
    let parent=null
    for(const entry of chain){
     const key='folder-'+entry.id
     let folder=folders.get(key)
     if(!folder){
      folder={key,title:entry.name,parent,children:[],all:[],direct:[]}
      folders.set(key,folder)
      const siblings=parent?parent.children:roots
      siblings.push(folder)
     }
     folder.all.push(x)
     parent=folder
    }
    parent.direct.push(x)
   }
   const order=(a,b)=>a.title.localeCompare(b.title,'es',{numeric:true,sensitivity:'base'})
   for(const node of folders.values())node.children.sort(order)
   roots.sort((a,b)=>b.all.filter(x=>!x.series).length-a.all.filter(x=>!x.series).length||order(a,b))
  }
  function folderCard(folder,saga=false){
   const candidates=folder.all.filter(hasArt)
   const distinct=new Map()
   for(const x of candidates){
    const key=x.series||x.id
    if(!distinct.has(key))distinct.set(key,x)
   }
   const pool=distinct.size>=3?Array.from(distinct.values()):candidates
   const photos=Array.from({length:Math.min(3,pool.length)},(_,i)=>pool[Math.floor(i*pool.length/Math.min(3,pool.length))])
   const total=folder.all.length
   const count=plural(total,saga?'película':'video')
   return '<button class="sx-folder" style="'+tone(folder.all[0])+'" data-'+(saga?'saga':'page')+'="'+esc(folder.key)+'" aria-label="Abrir '+(saga?'colección ':'carpeta ')+esc(folder.title)+', '+count+'">'+
    '<span class="sx-mosaic">'+photos.map(x=>'<span>'+image(x)+'</span>').join('')+'</span>'+
    '<span class="sx-folder-count">'+folderIcon+count+'</span><strong>'+esc(folder.title)+'</strong>'+icon('next')+'</button>'
  }
  function folderGrid(list){
   return '<div class="sx-folders">'+list.map(f=>folderCard(f)).join('')+'</div>'
  }
  function filmGroups(full=false){
   if(!sagas.size)return ''
   const list=[...sagas.values()].sort(compare)
   const more=!full&&list.length>3
   return '<section class="sx-row" data-row="collections"><div class="sx-heading"><h2>Colecciones de películas</h2>'+
    (more?'<button class="sx-all" data-page="collections">Ver todas '+icon('next')+'</button>':'')+
    '</div><div class="sx-folders sx-collections">'+(full?list:list.slice(0,3)).map(f=>folderCard(f,true)).join('')+'</div></section>'
  }
  function folderPage(node){
   const parent=node?.parent
   const title=node?node.title:'Carpetas'
   const back=node?parent?.key||'carpetas':'inicio'
   const backName=node?parent?.title||'Carpetas':'Inicio'
   const children=node?node.children:roots
   const direct=node?node.direct:[]
   const label=node?node.all.length+' '+(node.all.length===1?'video':'videos'):roots.length+' '+(roots.length===1?'carpeta':'carpetas')
   let html='<div class="sx-toolbar"><button data-page="'+esc(back)+'">'+icon('back')+esc(backName)+'</button></div>'+
    '<div class="sx-heading sx-folder-heading"><h2>'+esc(title)+'</h2><span class="sx-count">'+label+'</span></div>'
   if(children.length)html+=folderGrid(children)
   if(direct.length){
    const list=direct.slice().sort((a,b)=>a.series&&b.series?
     (a.season||0)-(b.season||0)||(a.episode||0)-(b.episode||0)||compare(a,b):compare(a,b))
    html+=row(node.key,children.length?'Videos en esta carpeta':'',list,false,true)
   }
   return html+(children.length||direct.length?'':empty('Sin carpetas','Aquí aparecerán las carpetas compartidas contigo.'))
  }
  function card(x,group,vertical){
   if(typeof group==='function')group=group(x)
   group=group&&!!x.series
   const title=group?showTitle(x):caption(x)
   const remaining=!group&&progress(x)?time(duration(x)-x.at):''
   const label=group?seasonInfo(x):remaining?remaining+' restantes':x.watched?'Vista':''
   const status=remaining?esc(remaining)+'<span class="sx-remaining"> restantes</span>':esc(label)
   const brief=[score(x),year(x),duration(x)&&!group?time(duration(x)):''].filter(Boolean).slice(0,2).join('<i></i>')
   return '<article class="sx-card"><button class="sx-tile" data-'+(group?'series':'play')+'="'+x.id+'" aria-label="'+(group||remote?'Abrir ':'Reproducir ')+esc(title)+' · '+kindName(x)+(label?' · '+esc(label):'')+'" title="'+esc(title)+'">'+
    '<span class="sx-thumb" style="'+tone(x)+'">'+image(x,false,vertical)+
    '<span class="sx-badges">'+kindBadge(x)+(label?'<span class="sx-tag">'+status+'</span>':'')+'</span>'+
    '<span class="sx-hover">'+icon(group?'next':'play')+'</span>'+
    (vertical?'':'<b>'+esc(title)+'</b>')+(group?'':progressLine(x))+'</span>'+
    (vertical?'<span class="sx-card-copy"><strong>'+esc(title)+'</strong><small>'+brief+'</small></span>':'')+'</button>'+
    '<button class="sx-details" data-info="'+x.id+'" aria-label="Detalles de '+esc(title)+'" title="Más información">'+icon('down')+'</button></article>'
  }
  function row(key,title,list,group=false,grid=false){
   if(!list.length)return ''
   const more=!grid&&list.length>6
   const vertical=key!=='continuar'&&!key.startsWith('episodes-')&&list.some(x=>x.poster)
   const cards=(grid?list:list.slice(0,18)).map(x=>card(x,group,vertical)).join('')
   return '<section class="sx-row'+(vertical?' sx-vertical':'')+'" data-row="'+esc(key)+'">'+(title?'<div class="sx-heading"><h2>'+esc(title)+'</h2>'+
    (more?'<button class="sx-all" data-page="'+esc(key)+'">Ver todo '+icon('next')+'</button>':'')+
    (grid?'<span class="sx-count">'+list.length+'</span>':'')+'</div>':'')+
    (grid?'<div class="sx-grid">'+cards+'</div>':'<div class="sx-shelf"><button class="sx-nav prev" data-scroll="-1" aria-label="Anterior" hidden>'+icon('prev')+'</button><div class="sx-rail">'+cards+'</div><button class="sx-nav next" data-scroll="1" aria-label="Siguiente" hidden>'+icon('next')+'</button></div>')+'</section>'
  }
  function empty(title,copy){
   return '<section class="empty">'+icon('list')+'<h2>'+esc(title)+'</h2><p>'+esc(copy)+'</p>'+
    (session()?.canAdmin&&!items.length?'<button data-help class="secondary">Agregar videos</button>':'')+'</section>'
  }
  function picker(x,id,active){
   const parts=seasons.get(showKey(x))
   return '<select class="sx-season" id="'+id+'" aria-label="Elegir temporada o sección">'+parts.map(p=>
    '<option value="'+esc(p.id)+'"'+(p===active?' selected':'')+'>'+esc(p.title)+'</option>'
   ).join('')+'</select>'
  }
  function episodeCopy(x){
   const title=x.series?episodeTitle(x,true):titleOf(x)
   const n=x.episode&&!/^episodio\s+\d+$/i.test(title)?'E'+x.episode:''
   return '<span class="sx-episode-name">'+(n?'<em>'+n+'</em>':'')+'<strong>'+esc(title)+'</strong></span>'
  }
  function seasonPage(x){
   const key=showKey(x),parts=seasons.get(key)
   const part=parts.find(p=>p.id===selected.get(key))||parts[0]
   const films=part.id==='films'
   const label=plural(part.list.length,films?'película':'episodio')
   const watched=part.list.filter(v=>v.watched).length
   const lead=part.list.filter(v=>v.at>0).sort((a,b)=>(b.updated||0)-(a.updated||0))[0]
   const tabs=remote?'<div class="tv-seasons" role="group" aria-label="Temporadas y secciones">'+parts.map(p=>
    '<button data-part="'+esc(p.id)+'" aria-pressed="'+(p===part)+'">'+esc(p.title)+'</button>').join('')+'</div>':''
   return '<section class="sx-season-page" data-row="episodes-'+x.id+'">'+
    (remote&&hasArt(x)?'<div class="tv-series-art">'+image(x,true)+'</div>':'')+
    '<div class="sx-toolbar"><button data-page="serie">'+icon('back')+'Series</button></div>'+
    '<div class="sx-season-head"><div><h2>'+esc(showTitle(x))+'</h2><span aria-live="polite">'+
    [label+(part.season?' en esta temporada':''),watched?plural(watched,films?'vista':'visto'):''].filter(Boolean).join(' · ')+
    '</span></div>'+(remote?'':picker(x,'sx-season',part))+'</div>'+tabs+
    (lead?'<button class="sx-season-resume" data-play="'+lead.id+'">'+icon('play')+'Continuar · '+esc(episodeTitle(lead,true))+'</button>':'')+
    (films?row('films-'+x.id,'',part.list,false,true):
    '<div class="sx-grid sx-episodes">'+part.list.map(v=>{
     const info=[v.watched?'Visto':v.at?'En curso':'',duration(v)?time(duration(v)):''].filter(Boolean).join(' · ')
     return '<article class="sx-card"><button class="sx-tile" data-play="'+v.id+'" aria-label="Reproducir '+esc(caption(v))+' · '+kindName(v)+'">'+
      '<span class="sx-thumb" style="'+tone(v)+'">'+image(v)+'<span class="sx-badges">'+kindBadge(v)+'</span><span class="sx-hover">'+icon('play')+'</span>'+progressLine(v)+'</span>'+
      '<span class="sx-episode-copy">'+episodeCopy(v)+'<small>'+esc(info)+'</small></span></button>'+
      '<button class="sx-details" data-info="'+v.id+'" aria-label="Detalles de '+esc(caption(v))+'">'+icon('down')+'</button></article>'
    }).join('')+'</div>')+'</section>'
  }
  function episodePanel(x,part){
   const films=part.id==='films'
   return '<div class="sx-section-select"><h3>'+plural(part.list.length,films?'película':'episodio')+'</h3>'+
    picker(x,'sx-modal-season',part)+'</div>'+part.list.map(v=>
     '<button class="sx-episode" data-play="'+v.id+'"><span class="sx-episode-image" style="'+tone(v)+'">'+image(v)+progressLine(v)+'</span>'+
     episodeCopy(v)+icon('play')+'</button>').join('')
  }
  function arrows(rail){
   const max=rail.scrollWidth-rail.clientWidth
   rail.previousElementSibling.hidden=rail.scrollLeft<4
   rail.nextElementSibling.hidden=max-rail.scrollLeft<4
  }
  function resize(){all('.sx-rail').forEach(arrows)}
  // Solo se usa el historial ya recibido para este perfil. Una serie cuenta
  // una sola vez, aunque se hayan visto muchos episodios de la misma temporada.
  function recommended(candidates){
   const history=items.filter(x=>x.kind!=='demo'&&(x.at>0||x.watched||x.myRating>0||x.saved))
    .sort((a,b)=>(b.updated||0)-(a.updated||0))
   const known=new Set(),weights=new Map()
   const keys=x=>[...genres(x).map(g=>['g:'+normalize(g),3]),[x.collectionId||x.collection,1],[x.folders?.at(-1)?.id,2]]
   const identity=x=>x.series?showKey(x):x.id
   for(const x of history){
    const key=identity(x)
    if(known.has(key))continue
    known.add(key)
    const taste=x.myRating>0?(x.myRating-5)/2:x.watched?1.5:1
    for(const [k,w] of keys(x))if(k)weights.set(k,(weights.get(k)||0)+w*taste)
   }
   if(!known.size)return []
   return candidates.filter(x=>!known.has(identity(x))).map(x=>({
    x,value:keys(x).reduce((n,[k])=>n+(weights.get(k)||0),0)
   })).filter(entry=>entry.value>0).sort((a,b)=>b.value-a.value||(b.x.rating||0)-(a.x.rating||0))
    .slice(0,36).map(entry=>entry.x)
  }
  function genreFilter(list){
   const options=new Map()
   for(const x of list)for(const g of genres(x))options.set(genreKey(g),g)
   if(!options.has(genre))genre=''
   if(!options.size)return ''
   const choices=[...options].sort((a,b)=>a[1].localeCompare(b[1],'es'))
   return '<select id="sx-genre" aria-label="Filtrar por género"><option value="">Todos los géneros</option>'+
    choices.map(([k,g])=>'<option value="'+k+'"'+(k===genre?' selected':'')+'>'+esc(g)+'</option>').join('')+'</select>'
  }
  const matchesGenre=x=>!genre||genres(x).some(g=>genreKey(g)===genre)
  function drawSearch(){
   const q=normalize(query.value)
   const terms=q.split(' ').filter(Boolean)
   const results=items.filter(x=>terms.every(word=>searchIndex.get(x.id).includes(word)))
   if(q)results.sort((a,b)=>Number(normalize(caption(b)).startsWith(q))-Number(normalize(caption(a)).startsWith(q)))
   const dirs=q&&!genre?Array.from(folders.values()).filter(f=>terms.every(word=>normalize(f.title).includes(word))):[]
   const filter=genreFilter(items)
   const seen=new Set()
   const combine=x=>x.series&&(!q||terms.every(w=>normalize(showTitle(x)).includes(w)))
   const list=results.filter(matchesGenre).filter(x=>{
    if(!combine(x))return true
    const key=showKey(x)
    if(seen.has(key))return false
    seen.add(key)
    return true
   })
   return (filter?'<div class="sx-toolbar">'+filter+'</div>':'')+
    (dirs.length?'<section class="sx-row"><div class="sx-heading"><h2>Carpetas</h2></div>'+folderGrid(dirs)+'</section>':'')+
    (row('search',q?'Resultados':'Todo el catálogo',list,combine,true)||(dirs.length?'':empty('Sin resultados','Prueba con otro título, género o año.')))
  }
  function render(keep=false){
   const before=new Map()
   if(keep)for(const rail of all('.sx-rail'))before.set(rail.closest('.sx-row').dataset.row,rail.scrollLeft)
   stopPreview()
   const active=folders.has(page)?'carpetas':page.startsWith('episodes-')?'serie':page.startsWith('saga-')||page==='collections'?'pelicula':page
   all('nav button').forEach(b=>b.setAttribute('aria-current',b.dataset.page===active&&search.hidden?'page':'false'))
   featured()
   const movies=items.filter(x=>x.kind==='pelicula')
   const series=Array.from(shows.values(),v=>v[0])
   const demos=items.filter(x=>x.kind==='demo')
   const recent=items.filter(x=>x.at>0).sort((a,b)=>b.updated-a.updated)
   const favorites=items.filter(x=>x.saved)
   const unseen=movies.filter(x=>!x.at&&!x.watched)
   const discover=unseen.slice(18).concat(unseen.slice(0,18))
   groups=new Map()
   const home=page==='inicio'&&search.hidden
   const group=(key,title,list,combined=false)=>{
    groups.set(key,{title,list,combined})
    return home?row(key,title,list,combined):''
   }
   let html=group('continuar',titles.continuar,recent)
   const library=[...movies,...series]
   html+=group('para-ti','Recomendadas para ti',recommended(library),true)
   html+=group('pelicula',movies.length>18?titles.recientes:titles.pelicula,movies)
   if(home&&roots.length)html+='<section class="sx-row"><div class="sx-heading"><h2>Carpetas</h2><button class="sx-all" data-page="carpetas">Ver todas '+icon('next')+'</button></div>'+folderGrid(roots.slice(0,3))+'</section>'
   html+=group('serie',titles.serie,series,true)+group('lista',titles.lista,favorites)
   if(home)html+=filmGroups()
   const categories=new Map()
   for(const x of library)for(const g of genres(x)){
    const key=genreKey(g)
    if(!categories.has(key))categories.set(key,{title:g,list:[],combined:true})
    categories.get(key).list.push(x)
   }
   let rails=0
   for(const [key,category] of [...categories].sort((a,b)=>b[1].list.length-a[1].list.length)){
    groups.set(key,category)
    const {title,list}=category
    if(home&&rails<6&&list.length>1&&list.length<library.length){
     html+=row(key,title,list,true)
     rails++
    }
   }
   if(unseen.length>18)html+=group('pendientes',titles.pendientes,discover)
   for(const subset of [movies,series]){
    for(const name of new Set(subset.map(x=>x.collection).filter(Boolean))){
     const list=subset.filter(x=>x.collection===name)
     if(list.length<subset.length&&!categories.has(genreKey(name)))html+=group('group-'+list[0].id,name,list,subset===series)
    }
   }
   if(movies.length>36){
    const watched=movies.filter(x=>x.watched)
    if(watched.length)html+=group('watched','Volver a ver',watched)
    html+=group('archivo','Del fondo del catálogo',movies.slice().reverse())
   }
   html+=group('cortos','Cortos de muestra',demos)
   rows.classList.toggle('below',!hero.hidden)
   if(!search.hidden){
    html=drawSearch()
   }else if(page==='carpetas'||folders.has(page)){
    html=folderPage(folders.get(page))
   }else if(page.startsWith('episodes-')){
    const x=byId.get(page.slice(9))
    html=x?.series?seasonPage(x):row('serie',titles.serie,series,true,true)
   }else if(page==='collections'||page.startsWith('saga-')){
    const saga=sagas.get(page.slice(5))
    html='<div class="sx-toolbar"><button data-page="pelicula">'+icon('back')+'Películas</button></div>'+
     (saga?row(page,saga.title,saga.all,false,true):filmGroups(true))
   }else if(page!=='inicio'){
    const group=groups.get(page)
    const source=group?.list||[]
    const filter=page.startsWith('genre-')?'':genreFilter(source)
    const films=page==='pelicula'&&sagas.size>0&&!genre
    const grouped=films&&!flatMovies
    const list=source.filter(x=>(!filter||matchesGenre(x))&&(!grouped||!membership.has(x.id)))
    if(order==='az')list.sort(compare)
    if(order==='rating')list.sort((a,b)=>(b.rating||0)-(a.rating||0))
    if(['recent','old'].includes(order)){
     const date=x=>(page==='continuar'||page==='watched'?x.updated:x.added)||0
     list.sort((a,b)=>(date(b)-date(a))*(order==='old'?-1:1))
    }
    html='<div class="sx-toolbar"><button data-page="inicio">'+icon('back')+'Inicio</button>'+
     (films?'<button data-flat class="sx-flat">'+(flatMovies?'Ver colecciones':'Ver todas las películas')+'</button>':'')+
     '<div class="sx-filters">'+filter+(list.length<2?'':'<select id="sx-sort" aria-label="Ordenar títulos">'+
      (page==='para-ti'?'<option value="match">Por afinidad</option>':'')+'<option value="recent">Recientes primero</option><option value="az">De la A a la Z</option><option value="old">Anteriores primero</option>'+
      (list.some(x=>x.rating>0)?'<option value="rating">Mejor puntuadas</option>':'')+'</select>')+'</div></div>'
    if(grouped)html+=filmGroups(true)
    html+=row(page,grouped?'Otras películas':titles[page]||group?.title||'Catálogo',list,group?.combined,true)|| (grouped?'':
     page==='lista'?empty('Tu lista está vacía','Abre los detalles de una película y pulsa + para guardarla.'):empty('Sin títulos','Prueba con otra sección del catálogo.'))
   }
   rows.innerHTML=html||empty('Tu biblioteca está vacía','Todavía no hay videos compartidos para esta cuenta.')
   if($('#sx-sort'))$('#sx-sort').value=order
   for(const rail of all('.sx-rail')){
    rail.scrollLeft=before.get(rail.closest('.sx-row').dataset.row)||0
    rail.onscroll=()=>arrows(rail)
   }
   requestAnimationFrame(resize)
   if(remote){
    const state={page,order,genre,flatMovies,query:query.value,search:!search.hidden}
    remote.view({state,active,home,keep,spotlight,restore:()=>{
     page=state.page;order=state.order;genre=state.genre;flatMovies=state.flatMovies
     query.value=state.query
     search.hidden=!state.search
     render(true)
    }})
   }
   watch()
  }
  // Solo un avance activo. Su vídeo es independiente y nunca guarda progreso.
  function clearClip(job){
   const clip=job.clip
   if(!clip)return
   job.clip=null
   clip.onplaying=clip.onended=clip.onerror=null
   clip.pause();clip.removeAttribute('src');clip.load();clip.remove()
  }
  function stopPreview(){
   clearTimeout(hoverTimer)
   const job=preview
   if(!job)return
   preview=null
   clearClip(job)
   job.card.classList.remove('sx-expanded')
   job.panel?.remove()
   rotation()
  }
  function expandPreview(job,x){
   const {tile,card}=job
   const group=!!tile.dataset.series
   const title=group?showTitle(x):caption(x)
   const info=[year(x),group?seasonInfo(x):duration(x)?time(duration(x)):'',genres(x)[0]].filter(Boolean)
   const action=group?'series':'play'
   const label=group?'Episodios':x.at?'Continuar':'Reproducir'
   const panel=job.panel=document.createElement('article')
   panel.className='sx-peek'
   panel.setAttribute('aria-label',title)
   panel.innerHTML='<div class="sx-peek-inner">'+
    '<button class="sx-tile sx-peek-art" data-'+action+'="'+x.id+'" aria-label="'+label+' · '+esc(title)+' · '+kindName(x)+'">'+kindBadge(x)+'</button>'+
    '<button class="sx-peek-replay" hidden title="Repetir avance" aria-label="Repetir avance">'+icon('reload')+'</button>'+
    '<div class="sx-peek-copy"><strong>'+esc(title)+'</strong>'+
    '<div class="sx-meta">'+score(x)+info.map(s=>'<span>'+esc(s)+'</span>').join('')+'</div>'+
    '<div class="sx-peek-tools"><button class="sx-peek-start" data-'+action+'="'+x.id+'">'+icon(group?'list':'play')+label+'</button>'+
    save(x)+'<button data-info="'+x.id+'" title="Más información" aria-label="Detalles de '+esc(title)+'">'+icon('down')+'</button></div></div></div>'
   const art=job.art=panel.querySelector('.sx-peek-art')
   const poster=tile.querySelector('img.loaded')
   if(poster){
    const image=new Image()
    image.alt='';image.className='sx-peek-still';image.src=poster.currentSrc||poster.src
    art.append(image)
   }
   // Salir del carrusel permite ampliar la tarjeta sin recortarla en los extremos.
   const box=card.getBoundingClientRect(),margin=10
   const top=Math.max(0,$('header').getBoundingClientRect().bottom)+margin
   const available=innerHeight-top-margin
   const viewport=document.documentElement.clientWidth,cx=box.left+box.width/2,cy=box.top+box.height/2
   // Los centros de ambas portadas contiguas deben quedar al alcance del ratón.
   const room=Math.min(cx,viewport-cx)-margin+box.width*.98
   const ideal=card.closest('.sx-vertical')?box.width*1.96:Math.max(330,box.width*1.42)
   const width=Math.min(viewport-2*margin,510,Math.max(272,Math.min(room,ideal,(available-150)*16/9)))
   panel.style.width=width+'px'
   document.body.append(panel)
   const h=panel.offsetHeight
   const left=Math.max(margin,Math.min(cx-width/2,viewport-width-margin))
   const bottom=Math.max(margin,innerHeight-h-margin)
   const y=Math.min(bottom,Math.max(top,cy-h/2))
   panel.style.left=left+'px'
   panel.style.top=y+'px'
   panel.style.setProperty('--sx-origin',(cx-left)+'px '+(cy-y)+'px')
   card.classList.add('sx-expanded')
   panel.onpointerleave=e=>{if(preview===job&&!card.contains(e.relatedTarget))stopPreview()}
  }
  function previewTile(e){
   if(remote)return
   const tile=e.target.closest('.sx-tile')
   if(!tile||tile===preview?.tile||tile.contains(e.relatedTarget)||!canPlay()||document.hidden||modal.open||player.open||
      e.pointerType==='touch'||!hover.matches||reduced.matches||navigator.connection?.saveData)return
   const x=byId.get(tile.dataset.play||tile.dataset.series)
   if(!x)return
   stopPreview()
   const job=preview={tile,card:tile.closest('.sx-card')}
   rotation()
   const valid=()=>preview===job&&tile.isConnected&&!document.hidden&&!modal.open&&!player.open&&canPlay()
   const end=()=>{if(preview===job)stopPreview()}
   function show(n){
    if(!valid())return end()
    const img=new Image()
    img.className='sx-scene';img.alt=''
    img.onload=()=>{
     if(!valid())return end()
     job.layer?.remove()
     job.layer=img
     job.art.append(img)
     requestAnimationFrame(()=>img.classList.add('loaded'))
     if(n===1)hoverTimer=setTimeout(()=>show(2),2800)
    }
    img.onerror=()=>{if(n===1)show(2)}
    img.src=address('scene/'+x.id+'/'+n)
   }
   function clipPreview(){
    if(!valid()||!tile.matches(':hover'))return end()
    expandPreview(job,x)
    if(!x.frame&&!x.compat)return
    const replay=job.panel.querySelector('.sx-peek-replay')
    const clip=job.clip=document.createElement('video')
    clip.muted=clip.defaultMuted=clip.playsInline=clip.disablePictureInPicture=true
    clip.className='sx-preview'
    clip.setAttribute('aria-hidden','true')
    const fallback=()=>{
     if(!job.clip||preview!==job)return
     clearTimeout(hoverTimer)
     clearClip(job)
     job.art.classList.remove('sx-previewing')
     replay.hidden=true
     if(x.frame)show(1)
    }
    clip.onplaying=()=>{
     if(!valid())return end()
     clearTimeout(hoverTimer)
     job.art.classList.add('sx-previewing')
    }
    clip.onerror=fallback
    clip.onended=()=>{replay.hidden=false}
    replay.onclick=()=>{
     replay.hidden=true
     clip.currentTime=0
     clip.play().catch(fallback)
    }
    job.art.append(clip)
    hoverTimer=setTimeout(fallback,19000)
    clip.src=address('preview/'+x.id)
    clip.play().catch(fallback)
   }
   job.start=clipPreview
   hoverTimer=setTimeout(clipPreview,400)
  }
  rows.addEventListener('pointerover',previewTile)
  rows.addEventListener('pointerout',e=>{
   if(!preview?.card.contains(e.target)||preview.panel?.contains(e.relatedTarget))return
   if(!(preview.panel?preview.card:preview.tile).contains(e.relatedTarget))stopPreview()
  })
  function scrollPreview(){
   if(!preview)return
   if(preview.panel)return stopPreview()
   // Esperar a que termine el desplazamiento, aunque el ratón no vuelva a moverse.
   clearTimeout(hoverTimer)
   hoverTimer=setTimeout(preview.start,400)
  }
  rows.addEventListener('scroll',scrollPreview,{capture:true,passive:true})
  window.addEventListener('scroll',scrollPreview,{passive:true})
  window.addEventListener('resize',stopPreview)
  window.addEventListener('blur',stopPreview)
  window.addEventListener('pagehide',stopPreview)
  function advanceScene(){
   const art=modal.querySelector('.sx-detail-art'),b=art?.querySelector('.sx-scene-next')
   if(!b||b.disabled||!openInfo?.frame||!canPlay())return
   const n=(Number(b.dataset.n)+1)%3
   const previous=art.querySelector('.sx-scene')
   const done=()=>{
    previous?.remove()
    b.dataset.n=String(n)
    b.querySelector('span').textContent=['Ver escena','Otra escena','Ver portada'][n]
    b.disabled=false
   }
   if(!n){done();return}
   const img=new Image()
   img.alt='';img.className='sx-scene'
   b.disabled=true
   b.querySelector('span').textContent='Cargando…'
   img.onload=()=>{
    if(!art.isConnected)return
    art.append(img);done()
    requestAnimationFrame(()=>img.classList.add('loaded'))
   }
   img.onerror=()=>{
    if(!art.isConnected)return
    b.disabled=false;b.querySelector('span').textContent='Reintentar'
    notice('No se pudo cargar la escena.')
   }
   img.src=address('scene/'+openInfo.id+'/'+n)
  }
  function trailer(x){
   if(!x.trailer||session()?.kids)return ''
   let url
   try{url=new URL(x.trailer)}catch{return ''}
   if(url.protocol!=='https:'||url.username||url.password||url.port)return ''
   let id
   if(url.hostname==='youtu.be')id=url.pathname.slice(1)
   if(['www.youtube.com','youtube.com','m.youtube.com'].includes(url.hostname)){
    id=url.pathname==='/watch'?url.searchParams.get('v'):url.pathname.match(/^\/embed\/([^/]+)$/)?.[1]
   }
   if(!id||!/^[\w-]{11}$/.test(id))return ''
   return '<a class="sx-trailer" href="https://www.youtube.com/watch?v='+id+'" target="_blank" rel="noopener noreferrer" aria-label="Ver tráiler en YouTube">'+icon('play')+'Tráiler ↗</a>'
  }
  function voteControls(x){
   if(x.kind==='demo'||session()?.temporary)return ''
   const vote=Number(x.myRating)||0
   const buttons=Array.from({length:10},(_,i)=>{
    const n=i+1
    return '<button data-vote="'+n+'" aria-pressed="'+(vote===n)+'" class="'+(vote>=n?'sx-chosen':'')+'" title="'+n+' de 10" aria-label="'+n+' de 10">'+star+'<small>'+n+'</small></button>'
   }).join('')
   return '<div class="sx-vote" role="group" aria-label="Tu puntuación"><div><strong>Tu puntuación'+(vote?' · '+vote+'/10':'')+'</strong>'+
    (vote?'<button data-vote="0">Quitar voto</button>':'')+'</div><div class="sx-stars">'+buttons+'</div></div>'
  }
  async function rate(x,rating){
   if(!x||x.voting||!Number.isInteger(rating)||rating<0||rating>10)return
   const control=modal.querySelector('.sx-vote')
   if(!control)return
   x.voting=true
   control.setAttribute('aria-busy','true')
   try{
    const result=await request('state',{id:x.id,rating,profile:session().profile})
    if(byId.get(x.id)!==x)return
    x.myRating=result.myRating??rating
    x.rating=result.rating
    x.ratingCount=result.ratingCount
    if(modal.open&&openInfo===x){
     ratingsChanged=true
     const copy=modal.querySelector('.sx-detail-copy')
     copy.querySelector('.sx-vote').outerHTML=voteControls(x)
     copy.querySelector('.sx-data').innerHTML=metadata(x,true)
     copy.querySelector('[data-vote="'+(rating||1)+'"]')?.focus({preventScroll:true})
    }else render(true)
    notice(rating?'Tu puntuación se guardó.':'Se quitó tu voto.')
   }catch(e){notice(e.message)}
   finally{x.voting=false;control.removeAttribute('aria-busy')}
  }
  function details(x,group=false){
   if(!x)return
   stopPreview()
   const key=showKey(x),parts=x.series?seasons.get(key):null
   const part=parts?.find(p=>p.id===(group?selected.get(key):sectionKey(x)))||parts?.[0]
   openSeries=parts?x:null
   if(group&&part)x=part.list.filter(v=>v.at>0).sort((a,b)=>b.updated-a.updated)[0]||part.list[0]
   openInfo=x
   const saga=membership.get(x.id)
   modal.classList.add('sx-info')
   const scene=x.frame?'<button class="sx-scene-next" data-n="0">'+icon('next')+'<span>Ver escena</span></button>':''
   const poster=x.poster?'<div class="sx-detail-poster">'+image(x,false,true)+'</div>':''
   showModal('<div class="sx-detail-art" style="'+tone(x)+'">'+image(x,true)+scene+'</div><div class="sx-detail-copy"><div class="sx-detail-title">'+poster+'<div>'+kindBadge(x)+'<h2>'+esc(caption(x))+'</h2><div class="sx-data">'+metadata(x,true)+'</div></div></div>'+progressLine(x)+
    '<div class="sx-actions">'+startButton(x)+save(x)+(x.at?'<button class="sx-restart" data-restart="'+x.id+'">'+icon('reload')+'Desde el inicio</button>':'')+'</div>'+
    (x.description?'<p>'+esc(x.description)+'</p>':'')+
    '<div class="sx-facts">'+[x.collection,x.ext,x.sub?'Subtítulos en español':''].filter(Boolean).map(esc).join(' · ')+trailer(x)+'</div>'+voteControls(x)+
    (part?'<div class="sx-modal-list">'+episodePanel(openSeries,part)+'</div>':saga?'<button class="sx-see-saga" data-saga="'+esc(saga.key)+'">Ver colección · '+esc(saga.title)+icon('next')+'</button>':'')+'</div>')
   if(scene)modal.querySelector('.sx-scene-next').onclick=advanceScene
   if(remote)modal.querySelector('.sx-actions .primary')?.focus({preventScroll:true})
   watch()
  }
  function go(where){
   modal.close()
   order=where==='archivo'?'old':where==='para-ti'?'match':'recent'
   genre=''
   page=where;query.value='';search.hidden=true
   render()
   if(!remote)window.scrollTo({top:0})
  }
  async function toggle(x){
   if(!x||x.saving)return
   x.saving=true
   try{
    const result=await request('state',{id:x.id,saved:!x.saved,viewer:session().profile})
    x.saved=result.saved
    render(true)
    if(modal.open&&openInfo===x){
     const b=modal.querySelector('[data-save]')
     b.outerHTML=save(x)
     modal.querySelector('[data-save]').focus({preventScroll:true})
    }
    notice(x.saved?'Agregado a Mi lista':'Quitado de Mi lista')
   }catch(e){notice(e.message)}
   finally{x.saving=false}
  }
  function select(n){
   if(!feature.length)return
   const focused=hero.contains(document.activeElement)?document.activeElement.dataset:null
   slide=(n+feature.length)%feature.length
   featured(true)
   watch()
   if(focused?.step)hero.querySelector('[data-step="'+focused.step+'"]')?.focus({preventScroll:true})
   else if(focused?.slide)hero.querySelector('[data-slide="'+slide+'"]')?.focus({preventScroll:true})
  }
  if('IntersectionObserver' in window){
   const viewport=new IntersectionObserver(([entry])=>{
    onScreen=entry.isIntersecting&&entry.intersectionRatio>=.15
    rotation()
   },{threshold:[0,.15]})
   viewport.observe(hero)
  }
  const dialogState=new MutationObserver(()=>{
   if(player.open||modal.open)stopPreview()
   rotation()
  })
  for(const dialog of [player,modal])dialogState.observe(dialog,{attributes:true,attributeFilter:['open']})
  document.addEventListener('visibilitychange',()=>{stopPreview();rotation()})
  reduced.addEventListener?.('change',()=>{stopPreview();rotationButton();rotation()})
  hero.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch'){pointing=true;rotation()}})
  hero.addEventListener('pointerleave',()=>{pointing=false;rotation()})
  hero.addEventListener('focusin',rotation)
  hero.addEventListener('focusout',()=>queueMicrotask(rotation))
  hero.addEventListener('touchstart',e=>{touch=e.touches[0];rotation()},{passive:true})
  hero.addEventListener('touchcancel',()=>{touch=null;rotation()},{passive:true})
  hero.addEventListener('touchend',e=>{
   if(!touch||!feature.length)return
   const end=e.changedTouches[0],dx=touch.clientX-end.clientX
   if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(touch.clientY-end.clientY)*2)select((slide+Math.sign(dx)+feature.length)%feature.length)
   touch=null
   rotation()
  },{passive:true})
  modal.addEventListener('close',()=>{
   openInfo=openSeries=null;modal.classList.remove('sx-info');$('#contents').replaceChildren()
   if(ratingsChanged&&!player.open)render(true)
   ratingsChanged=false
  })
  window.addEventListener('resize',resize)
  rows.onchange=e=>{
   const {id,value}=e.target
   if(id==='sx-sort')order=value
   else if(id==='sx-genre'){genre=value;if(order==='rating')order='recent'}
   else if(id==='sx-season'){
    const x=byId.get(page.slice(9))
    if(!x?.series)return
    selected.set(showKey(x),value)
   }
   else return
   render()
   document.getElementById(id)?.focus({preventScroll:true})
  }
  modal.addEventListener('change',e=>{
   if(e.target.id!=='sx-modal-season'||!openSeries)return
   const key=showKey(openSeries),part=seasons.get(key)?.find(p=>p.id===e.target.value)
   if(!part)return
   const top=e.target.getBoundingClientRect().top
   selected.set(key,part.id)
   details(openSeries,true)
   if(page.startsWith('episodes-'))render(true)
   const current=modal.querySelector('#sx-modal-season')
   modal.scrollTop+=current.getBoundingClientRect().top-top
   current.focus({preventScroll:true})
  })
  $('#brand').onclick=()=>go('inicio')
  query.placeholder='Busca por título, género, carpeta o año'
  query.setAttribute('aria-label',query.placeholder)
  $('#search').onclick=()=>{genre='';search.hidden=false;query.focus();render();window.scrollTo(0,0)}
  let searchFrame
  query.oninput=()=>{
   if(remote){render();return}
   cancelAnimationFrame(searchFrame)
   searchFrame=requestAnimationFrame(()=>{if(!search.hidden)render()})
  }
  $('#closeQuery').onclick=()=>go(page)
  document.addEventListener('keydown',e=>{
   if(e.defaultPrevented)return
   if(preview?.panel&&e.key==='Escape'){stopPreview();return}
   if(e.key==='Escape'&&!$('#player').open&&!modal.open&&!search.hidden)go(page)
  })
  document.addEventListener('click',e=>{
   const b=e.target.closest('button')
   if(!b)return
   const d=b.dataset
   if(d.page){
    if(remote&&b.closest('.sx-toolbar')&&remote.up(d.page))return
    go(d.page)
   }
   else if(remote&&d.part){
    const x=byId.get(page.slice(9))
    if(!x?.series)return
    selected.set(showKey(x),d.part)
    render()
   }
   else if(d.slide!==undefined)select(+d.slide)
   else if(d.step)select(slide+Number(d.step))
   else if(d.rotate!==undefined){paused=!paused;rotationButton();rotation()}
   else if(d.vote!==undefined)rate(openInfo,Number(d.vote))
   else if(remote&&d.play&&b.matches('.sx-tile')&&!b.closest('.sx-episodes'))details(byId.get(d.play))
   else if(d.play||d.restart){stopPreview();modal.close();play(byId.get(d.play||d.restart),!!d.restart)}
   else if(d.info)details(byId.get(d.info),!!b.closest('.sx-card,.sx-peek')?.querySelector('[data-series]'))
   else if(d.save)toggle(byId.get(d.save))
   else if(d.series)go('episodes-'+d.series)
   else if(d.saga)go('saga-'+d.saga)
   else if(d.flat!==undefined){flatMovies=!flatMovies;render();rows.querySelector('[data-flat]')?.focus()}
   else if(d.scroll){
    const rail=b.parentElement.querySelector('.sx-rail')
    rail.scrollBy({left:Math.sign(+d.scroll)*rail.clientWidth*.9,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
   }
  })
  return {
   load(list,reset){
    items=list
    searchIndex=new Map(items.map(x=>[x.id,normalize([caption(x),x.title,x.collection,x.series,x.relatedSeries,
     x.season?'temporada '+x.season:'',x.episode?'episodio '+x.episode:'',...(x.folders||[]).map(f=>f.name),
     ...genres(x),year(x),x.ext,x.description].join(' '))]))
    buildFolders()
    if(page.startsWith('folder-')&&!folders.has(page))page='carpetas'
    const nav=$('nav [data-page="carpetas"]')
    if(nav)nav.hidden=!roots.length
    byId=new Map(items.map(x=>[x.id,x]))
    organize(reset)
    const personal=items.filter(x=>x.kind!=='demo')
    const pool=(personal.length?personal:items.slice())
    const rank=x=>(hasArt(x)?32:0)+(x.kind==='pelicula'?16:0)+(x.description?8:0)+(x.poster?4:0)+(x.watched?0:2)+(x.rating||0)/10
    pool.sort((a,b)=>rank(b)-rank(a))
    const picked=new Set()
    feature=[]
    for(const x of pool){
     const key=x.series?showKey(x):x.id
     if(picked.has(key))continue
     picked.add(key)
     feature.push(x.series?shows.get(key)?.[0]||x:x)
     if(feature.length===5)break
    }
    if(reset||slide>=feature.length)slide=0
    if(reset){
     page='inicio';order='recent';genre='';search.hidden=true;query.value=''
     if(remote){clearTimeout(artTimer);hero.replaceChildren();remote.reset()}
    }
    render(!reset)
   },
   next(x){
    const list=x.series?shows.get(showKey(x)):null
    if(!list)return
    const i=list.findIndex(v=>v.id===x.id)
    const next=i>=0&&list[i+1]
    if(next&&(sectionKey(next)===sectionKey(x)||x.season>0&&next.season===x.season+1))return next
   },
   refresh:()=>render(true),watch
  }
 }
}
