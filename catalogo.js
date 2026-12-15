'use strict'
window.SxCatalog={
 create({address,canPlay,play,request,session,notice,showModal,icon,esc}){
  const $=s=>document.querySelector(s),all=s=>document.querySelectorAll(s)
  const rows=$('#rows'),hero=$('#hero'),modal=$('#modal'),search=$('#searchbar'),query=$('#query')
  const titles={pelicula:'Películas',serie:'Series',lista:'Mi lista',recientes:'Recién añadidas',pendientes:'Por descubrir',continuar:'Seguir viendo'}
  const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
  const pretty=s=>s.replace(/[\s([]+(?:2160p|1080[pi]|720p|480p|4k|bluray|blu-ray|b[dr]rip|webrip|web[- ]?dl|hdtv|x26[45]|h[ .]?26[45])\b.*$/i,'').replace(/[\s-]+$/,'').trim()||s
  const showKey=x=>JSON.stringify([x.collection||'',x.series])
  const caption=x=>x.series?x.series+' · '+pretty(x.title):pretty(x.title)
  const duration=x=>x.sourceDuration||x.duration||0
  const time=s=>s>=3600?Math.floor(s/3600)+' h '+Math.floor(s/60%60)+' min':s>=60?Math.floor(s/60)+' min':Math.ceil(s)+' s'
  const compare=(a,b)=>a.title.localeCompare(b.title,'es',{numeric:true,sensitivity:'base'})
  const progress=x=>x.at>0&&duration(x)>0?Math.min(100,100*x.at/duration(x)):0
  const infoIcon='<svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="9.5"/><path d="M12 11v5.5M12 7.4v.2"/></svg>'
  let items=[],feature=[],slide=0,page='inicio',order='recent',byId=new Map(),shows=new Map(),groups=new Map()
  let openInfo=null,observer,touch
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
     else img.hidden=true
     inFlight--
     fill()
    }
    img.onload=img.onerror=finish
    img.src=address(img.dataset.image)
   }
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
     if(canPlay()){
      img.onload=()=>img.classList.add('loaded')
      img.onerror=()=>{img.hidden=true}
      img.src=address(img.dataset.image)
     }
    }else if(observer)observer.observe(img)
    else waiting.add(img)
   }
   fill()
  }
  function image(x,wide=false){
   if(!x.cover&&!x.frame)return ''
   return '<img alt="" decoding="async" data-image="'+(wide?'backdrop/':'cover/')+esc(x.id)+'">'
  }
  const tone=x=>'--tone:'+([...x.id].reduce((a,c)=>(a*31+c.charCodeAt(0))%360,0))
  const progressLine=x=>progress(x)?'<span class="sx-progress"><i style="width:'+progress(x)+'%"></i></span>':''
  const save=x=>'<button class="sx-save" data-save="'+x.id+'" aria-pressed="'+!!x.saved+'" title="'+(x.saved?'Quitar de mi lista':'Agregar a mi lista')+'" aria-label="'+(x.saved?'Quitar de mi lista':'Agregar a mi lista')+'">'+icon(x.saved?'check':'plus')+'</button>'
  function metadata(x){
   const kind=x.kind==='serie'?'Serie':x.kind==='demo'?'Corto':'Película'
   return '<div class="sx-meta"><span>'+esc(x.genre||kind)+'</span>'+
    (duration(x)?'<span>'+time(duration(x))+'</span>':'')+
    (x.sub?'<span>Subtítulos</span>':'')+
    (x.watched?'<span class="seen">Vista</span>':x.at&&duration(x)?'<span>Faltan '+time(Math.max(0,duration(x)-x.at))+'</span>':'')+'</div>'
  }
  function startButton(x){
   return '<button class="primary" data-play="'+x.id+'">'+icon('play')+(x.at?'Continuar':x.watched?'Volver a ver':'Reproducir')+'</button>'
  }
  function featured(){
   hero.hidden=!feature.length||page!=='inicio'||!search.hidden
   if(hero.hidden){hero.innerHTML='';return}
   const x=feature[slide],title=pretty(x.series||x.title)
   const dots=feature.map((m,i)=>'<button data-slide="'+i+'" aria-label="'+esc(caption(m))+'" aria-pressed="'+(slide===i)+'"></button>').join('')
   hero.innerHTML='<div class="sx-backdrop" style="'+tone(x)+'">'+image(x,true)+'</div>'+
    '<div class="sx-copy"><div class="sx-kicker"><i></i>'+(x.kind==='serie'?'Serie destacada':x.kind==='demo'?'Corto destacado':'Película destacada')+'</div>'+
    '<h1 class="'+(title.length>34?'compact':title.length>16?'medium':'')+'">'+esc(title)+'</h1>'+metadata(x)+
    (x.description?'<p>'+esc(x.description)+'</p>':x.series?'<p>'+esc(pretty(x.title))+'</p>':'')+
    '<div class="sx-actions">'+startButton(x)+'<button class="secondary" data-info="'+x.id+'">'+infoIcon+'Más información</button>'+save(x)+'</div></div>'+
    (feature.length>1?'<div class="sx-slides"><button class="switch" data-slide="'+((slide+feature.length-1)%feature.length)+'" aria-label="Anterior">'+icon('prev')+'</button>'+dots+'<button class="switch" data-slide="'+((slide+1)%feature.length)+'" aria-label="Siguiente">'+icon('next')+'</button></div>':'')
  }
  function card(x,group){
   const title=group?x.series:caption(x)
   const label=group?shows.get(showKey(x)).length+' episodios':progress(x)?time(duration(x)-x.at)+' restantes':x.watched?'Vista':''
   return '<article class="sx-card"><button class="sx-tile" data-'+(group?'series':'play')+'="'+x.id+'" aria-label="'+(group?'Abrir ':'Reproducir ')+esc(title)+'">'+
    '<span class="sx-thumb" style="'+tone(x)+'"><span class="sx-placeholder">'+esc(title)+'</span>'+image(x)+
    (label?'<span class="sx-tag">'+esc(label)+'</span>':'')+
    '<span class="sx-hover">'+icon(group?'next':'play')+'</span>'+(group?'':progressLine(x))+'</span>'+
    '<b title="'+esc(title)+'">'+esc(title)+'</b></button>'+
    '<button class="sx-details" data-info="'+x.id+'" aria-label="Detalles de '+esc(title)+'">'+icon('down')+'</button></article>'
  }
  function row(key,title,list,group=false,grid=false){
   if(!list.length)return ''
   const more=!grid&&list.length>6
   const cards=(grid?list:list.slice(0,18)).map(x=>card(x,group)).join('')
   return '<section class="sx-row" data-row="'+esc(key)+'"><div class="sx-heading"><h2>'+esc(title)+'</h2>'+
    (more?'<button class="sx-all" data-page="'+esc(key)+'">Ver todo '+icon('next')+'</button>':'')+
    (grid?'<span class="sx-count">'+list.length+'</span>':'')+'</div>'+
    (grid?'<div class="sx-grid">'+cards+'</div>':'<div class="sx-shelf"><button class="sx-nav prev" data-scroll="-1" aria-label="Anterior" hidden>'+icon('prev')+'</button><div class="sx-rail">'+cards+'</div><button class="sx-nav next" data-scroll="1" aria-label="Siguiente" hidden>'+icon('next')+'</button></div>')+'</section>'
  }
  function empty(title,copy){
   return '<section class="empty">'+icon('list')+'<h2>'+esc(title)+'</h2><p>'+esc(copy)+'</p>'+
    (session()?.canAdmin&&!items.length?'<button data-help class="secondary">Agregar videos</button>':'')+'</section>'
  }
  function arrows(rail){
   const max=rail.scrollWidth-rail.clientWidth
   rail.previousElementSibling.hidden=rail.scrollLeft<4
   rail.nextElementSibling.hidden=max-rail.scrollLeft<4
  }
  function resize(){all('.sx-rail').forEach(arrows)}
  function render(keep=false){
   const before=new Map()
   if(keep)for(const rail of all('.sx-rail'))before.set(rail.closest('.sx-row').dataset.row,rail.scrollLeft)
   all('nav button').forEach(b=>b.setAttribute('aria-current',b.dataset.page===page&&search.hidden?'page':'false'))
   featured()
   const movies=items.filter(x=>x.kind==='pelicula')
   const series=Array.from(shows.values(),v=>v[0])
   const demos=items.filter(x=>x.kind==='demo')
   const recent=items.filter(x=>x.at>0).sort((a,b)=>b.updated-a.updated)
   const favorites=items.filter(x=>x.saved)
   const unseen=movies.filter(x=>!x.at&&!x.watched)
   const discover=unseen.slice(18).concat(unseen.slice(0,18))
   groups=new Map()
   const group=(key,title,list,combined=false)=>{groups.set(key,{title,list,combined});return row(key,title,list,combined)}
   let html=group('continuar',titles.continuar,recent)
   html+=group('pelicula',movies.length>18?titles.recientes:titles.pelicula,movies)
   html+=group('serie',titles.serie,series,true)+group('lista',titles.lista,favorites)
   if(unseen.length>18)html+=group('pendientes',titles.pendientes,discover)
   for(const subset of [movies,series]){
    for(const name of new Set(subset.map(x=>x.collection).filter(Boolean))){
     const list=subset.filter(x=>x.collection===name)
     if(list.length<subset.length)html+=group('group-'+list[0].id,name,list,subset===series)
    }
   }
   if(movies.length>36){
    const watched=movies.filter(x=>x.watched)
    if(watched.length)html+=group('watched','Volver a ver',watched)
    html+=group('archivo','Del fondo del catálogo',movies.slice().reverse())
   }
   html+=group('cortos','Cortos de muestra',demos)
   for(const list of shows.values())groups.set('episodes-'+list[0].id,{title:list[0].series,list,combined:false})
   rows.classList.toggle('below',!hero.hidden)
   if(!search.hidden){
    const q=normalize(query.value.trim())
    const results=items.filter(x=>normalize(caption(x)+' '+[x.collection,x.genre,x.ext].join(' ')).includes(q))
    html=row('search',q?'Resultados':'Todo el catálogo',results,false,true)||empty('Sin resultados','Prueba con otro título.')
   }else if(page!=='inicio'){
    const group=groups.get(page),episode=page.startsWith('episodes-')
    const list=group?.list.slice()||[]
    if(order==='az'&&!episode)list.sort(compare)
    if(!episode&&order!=='az'){
     const date=x=>(page==='continuar'||page==='watched'?x.updated:x.added)||0
     list.sort((a,b)=>(date(b)-date(a))*(order==='old'?-1:1))
    }
    html='<div class="sx-toolbar"><button data-page="'+(episode?'serie':'inicio')+'">'+icon('back')+(episode?'Series':'Inicio')+'</button>'+
     (episode||list.length<2?'':'<select id="sx-sort" aria-label="Ordenar títulos"><option value="recent">Recientes primero</option><option value="az">De la A a la Z</option><option value="old">Anteriores primero</option></select>')+'</div>'
    html+=row(page,titles[page]||group?.title||'Catálogo',list,group?.combined,true)||
     (page==='lista'?empty('Tu lista está vacía','Abre los detalles de una película y pulsa + para guardarla.'):empty('Sin títulos','Prueba con otra sección del catálogo.'))
   }
   rows.innerHTML=html||empty('Tu biblioteca está vacía','Todavía no hay videos compartidos para esta cuenta.')
   if($('#sx-sort'))$('#sx-sort').value=order
   for(const rail of all('.sx-rail')){
    rail.scrollLeft=before.get(rail.closest('.sx-row').dataset.row)||0
    rail.onscroll=()=>arrows(rail)
   }
   requestAnimationFrame(resize)
   watch()
  }
  function details(x){
   if(!x)return
   openInfo=x
   const list=x.series?shows.get(showKey(x)):null
   modal.classList.add('sx-info')
   showModal('<div class="sx-detail-art" style="'+tone(x)+'">'+image(x,true)+'</div><div class="sx-detail-copy"><h2>'+esc(caption(x))+'</h2>'+metadata(x)+progressLine(x)+
    '<div class="sx-actions">'+startButton(x)+save(x)+(x.at?'<button class="sx-restart" data-restart="'+x.id+'">'+icon('reload')+'Desde el inicio</button>':'')+'</div>'+
    (x.description?'<p>'+esc(x.description)+'</p>':'')+
    '<div class="sx-facts">'+[x.collection,x.ext,x.sub?'Subtítulos en español':''].filter(Boolean).map(esc).join(' · ')+'</div>'+
    (list?'<h3>Episodios</h3>'+list.map(v=>'<button class="sx-episode" data-play="'+v.id+'">'+icon('play')+esc(pretty(v.title))+'</button>').join(''):'')+'</div>')
   watch()
  }
  function go(where){
   modal.close()
   order=where==='archivo'?'old':'recent'
   page=where;query.value='';search.hidden=true
   render()
   window.scrollTo({top:0})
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
  function select(n){slide=n;featured();watch()}
  hero.addEventListener('touchstart',e=>{touch=e.touches[0]},{passive:true})
  hero.addEventListener('touchend',e=>{
   if(!touch||!feature.length)return
   const end=e.changedTouches[0],dx=touch.clientX-end.clientX
   if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(touch.clientY-end.clientY)*2)select((slide+Math.sign(dx)+feature.length)%feature.length)
   touch=null
  },{passive:true})
  modal.addEventListener('close',()=>{openInfo=null;modal.classList.remove('sx-info');$('#contents').replaceChildren()})
  window.addEventListener('resize',resize)
  rows.onchange=e=>{if(e.target.id==='sx-sort'){order=e.target.value;render()}}
  $('#brand').onclick=()=>go('inicio')
  $('#search').onclick=()=>{search.hidden=false;query.focus();render();window.scrollTo(0,0)}
  query.oninput=()=>render()
  $('#closeQuery').onclick=()=>go(page)
  document.addEventListener('keydown',e=>{
   if(e.key==='Escape'&&!$('#player').open&&!modal.open&&!search.hidden)go(page)
  })
  document.addEventListener('click',e=>{
   const b=e.target.closest('button')
   if(!b)return
   const d=b.dataset
   if(d.page)go(d.page)
   else if(d.slide!==undefined)select(+d.slide)
   else if(d.play||d.restart){modal.close();play(byId.get(d.play||d.restart),!!d.restart)}
   else if(d.info)details(byId.get(d.info))
   else if(d.save)toggle(byId.get(d.save))
   else if(d.series)go('episodes-'+d.series)
   else if(d.scroll){
    const rail=b.parentElement.querySelector('.sx-rail')
    rail.scrollBy({left:Math.sign(+d.scroll)*rail.clientWidth*.9,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
   }
  })
  return {
   load(list,reset){
    items=list
    byId=new Map(items.map(x=>[x.id,x]))
    shows=new Map()
    for(const x of items.filter(v=>v.kind==='serie')){
     const key=showKey(x)
     if(!shows.has(key))shows.set(key,[])
     shows.get(key).push(x)
    }
    for(const ep of shows.values())ep.sort((a,b)=>a.season-b.season||a.episode-b.episode||compare(a,b))
    const personal=items.filter(x=>x.kind!=='demo')
    const pool=personal.length?personal:items
    feature=[...pool.filter(x=>x.cover||x.frame),...pool.filter(x=>!x.cover&&!x.frame)].slice(0,5)
    if(reset||slide>=feature.length)slide=0
    if(reset){page='inicio';order='recent';search.hidden=true;query.value=''}
    render(!reset)
   },
   next(x){
    const list=x.series?shows.get(showKey(x)):null
    return list?.[list.indexOf(x)+1]
   },
   refresh:()=>render(true),watch
  }
 }
}
