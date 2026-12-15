const $ = s => document.querySelector(s)
const $$ = s => document.querySelectorAll(s)
const esc = v => String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const glyphs = {
 install:'<path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/>',
 play:'<path fill="currentColor" stroke="none" d="M5 3.8C5 2.4 6.5 1.7 7.7 2.4l13.1 8.1a1.8 1.8 0 0 1 0 3L7.7 21.6C6.5 22.3 5 21.6 5 20.2Z"/>',
 plus:'<path d="M5 12h14M12 5v14"/>', check:'<path d="m4 12 5 5L20 6"/>',
 close:'<path d="m5 5 14 14M19 5 5 19"/>', back:'<path d="M20 12H4m7-7-7 7 7 7"/>',
 prev:'<path d="m15 5-7 7 7 7"/>', next:'<path d="m9 5 7 7-7 7"/>',
 search:'<circle cx="10.6" cy="10.6" r="7.4"/><path d="m16 16 5.2 5.2"/>',
 folder:'<path d="M2 7V5a2 2 0 0 1 2-2h5l3 3h8a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2Z"/><path d="M9 13.5h6m-3-3v6"/>',
 down:'<path d="m6 9 6 6 6-6"/>',list:'<path d="M5 4h14v17l-7-5-7 5Z"/>',
 reload:'<path d="M20.6 9A9 9 0 1 0 20 16M21 3v6h-6"/>',
 leave:'<path d="M10 4H4v16h6m4-13 5 5-5 5m-5-5h10"/>'
}
const icon=n=>'<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+glyphs[n]+'</svg>'
for(const [sel,key] of Object.entries({'#search':'search','#closeQuery':'close','.dismiss':'close','.icon.back':'back'}))$(sel).innerHTML=icon(key)
const video=$('video'), player=$('#player'),modal=$('#modal')
const standalone=matchMedia('(display-mode: standalone)')
let installPrompt=null,installed=false,temporary=false
function installButtons(){
 for(const btn of $$('[data-install]')){
  btn.hidden=temporary||installed||standalone.matches||navigator.standalone===true
  btn.innerHTML=icon('install')+'Instalar SxMedia'
 }
}
window.addEventListener('beforeinstallprompt',event=>{
 event.preventDefault()
 installPrompt=event
 installButtons()
})
standalone.addEventListener?.('change',installButtons)
window.addEventListener('appinstalled',()=>{
 installed=true;installPrompt=null;installButtons()
 notice('SxMedia se instaló en este dispositivo.')
})
installButtons()
async function installApp(){
 if(installPrompt){
  const prompt=installPrompt
  installPrompt=null
  try{
   await prompt.prompt()
   await prompt.userChoice
   return
  }catch{}
 }
 const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
 const android=/Android/.test(navigator.userAgent)
 const steps=ios
  ?'En Safari, pulsa <b>Compartir</b> y elige <b>Agregar a pantalla de inicio</b>. Si aparece la opción, activa <b>Abrir como app web</b> y toca <b>Agregar</b>.'
  :android?'Abre el menú de Chrome y toca <b>Instalar aplicación</b> o <b>Agregar a la pantalla principal</b>.'
   :'En Chrome o Edge, pulsa el icono de instalación en la barra de direcciones o busca <b>Instalar SxMedia</b> en el menú. En Safari para Mac, usa <b>Archivo → Añadir al Dock</b>.'
 const text=window.isSecureContext?steps:'Abre el enlace HTTPS de SxMedia en el dispositivo donde quieras instalarla. Necesitas una conexión segura para instalar la aplicación.'
 showModal('<img class="appIcon" src="./icon-192.png" alt=""><h2>Instalar SxMedia</h2><p>'+text+'</p><p>Puedes seguir viendo videos desde el navegador. Necesitas conexión a Internet para reproducirlos.</p>')
}
const pages={pelicula:'Películas',serie:'Series',lista:'Mi lista'}
const fold=v=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
const time=s=>s>=3600?Math.floor(s/3600)+' h '+Math.floor(s/60%60)+' min':s>=60?Math.floor(s/60)+' min':Math.floor(s)+' s'
const showKey=x=>JSON.stringify([x.collection||'',x.series])
const fullTitle=x=>x.series?x.series+' · '+x.title:x.title
const byId=id=>items.find(x=>x.id===id)
const artwork=x=>x.cover&&canPlay()?'background-image:url('+mediaAddress('cover/'+x.id)+')':'--tone:'+(parseInt(x.id.slice(-4),16)%360)
const sortEpisodes=(a,b)=>a.season-b.season||a.episode-b.episode||a.title.localeCompare(b.title,'es',{numeric:true})
let session,items=[],page='inicio',index=0,feature=[],playing=null,timeout,hideTimer,seriesName='',scanErrors=0
function notice(text){
 const layer=modal.open?modal:player.open?player:document.body
 if($('#toast').parentElement!==layer)layer.append($('#toast'))
 $('#toast').textContent=text;$('#toast').hidden=false
 clearTimeout(timeout);timeout=setTimeout(()=>$('#toast').hidden=true,3700)
}

'use strict'
const serverKey='MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEhbJxOiGdPXC1afn4SaqZM3vNRK/ebdvFvz40saEskwrHcJsqu4hSJDs6Ra+hPr6gsRVZ4mIP6Ysa17Pw5htkEQ=='
const el=id=>document.getElementById(id)
let channel=null
function mediaAddress(path){return './media/'+channel.id+'/'+path}
function statusText(text,alive){
 for(const e of document.querySelectorAll('.status span'))e.textContent=text
 for(const e of document.querySelectorAll('.status i'))e.classList.toggle('down',!alive)
}
async function directory(latest=false){
 const source=latest?'https://raw.githubusercontent.com/Sxmmy123/Sxmedia/main/servidor.json':'./servidor.json'
 try{
  const response=await fetch(source+'?c='+Math.floor(Date.now()/15000),{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(6000)})
  if(!response.ok)return ''
  const c=await response.json()
  if(!c.url||c.caduca&&!(Date.parse(c.caduca)>Date.now()))return ''
  const target=new URL(c.url)
  if(!/^https:\/\/[a-z0-9-]+\.((?:app\.)?lhr\.life|localhost\.run)$/.test(target.origin)||target.href!==target.origin+'/')return ''
  return target.origin
 }catch{return ''}
}
async function connectViewer(prepared){
 let previous=''
 for(const latest of [false,true]){
  const address=await directory(latest)
  if(!address||address===previous)continue
  previous=address
  if(prepared?.address===address&&Date.now()-prepared.time<20000)return prepared
  try{
   const session=await SxCanal.open(address,serverKey)
   return {address,session,time:Date.now()}
  }catch{}
 }
 throw Error('El servidor de Sxmedia no responde.')
}
function tellWorker(worker,data){
 return new Promise((resolve,reject)=>{
  const ports=new MessageChannel()
  const timeout=setTimeout(()=>{ports.port1.close();reject(Error('Actualiza la página para activar el reproductor.'))},3500)
  ports.port1.onmessage=()=>{clearTimeout(timeout);ports.port1.close();resolve()}
  worker.postMessage(data,[ports.port2])
 })
}
let workerReady,attachedWorker=null
function canPlay(){
 return !!attachedWorker&&attachedWorker===navigator.serviceWorker?.controller
}
async function attachPlayer(current){
 try{
  if(!await workerReady||channel!==current)return
  const worker=navigator.serviceWorker.controller
  await tellWorker(worker,{type:'sx-attach',channel:current.id})
  if(channel===current){
   attachedWorker=worker
   if(!el('access').hidden)return
   if(items.some(x=>x.cover))render()
  }
 }catch{}
}
function startWorker(){
 if(!('serviceWorker' in navigator))return Promise.resolve(false)
 navigator.serviceWorker.addEventListener('message',e=>{
  const sender=e.source
  if(!sender||sender.scriptURL!==new URL('./sw.js',location.href).href||e.data?.type!=='sx-keys')return
  e.ports[0]?.postMessage(channel&&e.data.id===channel.id?channel:null)
 })
 return (async()=>{
  await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'})
  await navigator.serviceWorker.ready
  for(let i=0;i<40;i++){
   if(navigator.serviceWorker.controller){
    try{await tellWorker(navigator.serviceWorker.controller,{type:'sx-ready'});return true}catch{}
   }
   await new Promise(r=>setTimeout(r,150))
  }
  return false
 })().catch(()=>false)
}
workerReady=startWorker()
let pendingChannel=null,readyCheck=0,retryTimer
function retryAccess(){
 clearTimeout(retryTimer)
 if(!channel)retryTimer=setTimeout(accessReady,20000)
}
function notAvailable(){
 pendingChannel=null
 statusText('Sin conexión',false)
 el('serviceInfo').hidden=false
 el('serviceInfo').textContent='El servidor de Sxmedia no responde. Reintentaremos la conexión en 20 segundos.'
 retryAccess()
}
async function accessReady(){
 if(channel||el('enter').disabled)return
 if(document.hidden)return retryAccess()
 const tick=++readyCheck
 clearTimeout(retryTimer)
 try{
  const connection=await connectViewer()
  if(tick!==readyCheck||channel||el('enter').disabled)return
  pendingChannel=connection
  el('serviceInfo').hidden=true
  statusText('En línea',true)
 }catch{
  if(tick===readyCheck&&!channel&&!el('enter').disabled)notAvailable()
 }
}
window.addEventListener('online',accessReady)
window.addEventListener('offline',()=>{if(!channel)notAvailable()})
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!channel&&(!pendingChannel||Date.now()-pendingChannel.time>50000))accessReady()})
async function request(path,body){
 if(!channel)throw Error('Inicia sesión para continuar.')
 let r
 try{
  r=await SxCanal.request(channel,path==='scan'?'library':path,body,null,false,AbortSignal.timeout(path==='library'?90000:25000))
 }catch(err){
  if(err.status===401&&path!=='login')location.reload()
  throw Error(err.status===400?'Usa una cuenta de espectador.':'Se perdió la conexión con el servidor. Vuelve a intentarlo.')
 }
 const data=await r.json()
 if(!r.ok){
  if(r.status===401&&path!=='login')location.reload()
  throw Error(data.error||'El servidor no pudo completar la operación.')
 }
 return data
}
async function enter(e){
 e.preventDefault()
 const login=el('auth'),btn=el('enter'),msg=document.querySelector('.err')
 if(btn.disabled)return
 const {username,password}=Object.fromEntries(new FormData(login))
 if(!username.trim()||/^(admin|casa|invitado)$/i.test(username.trim())||password.length<10){
  msg.textContent='Esta página es para espectadores con una contraseña de al menos 10 caracteres. Para administrar cuentas, abre el panel de Sxmedia en la PC del servidor.'
  return
 }
 btn.disabled=true;msg.textContent='';btn.textContent='Conectando…'
 let authenticatedServer=false,loggedIn=false
 ++readyCheck
 clearTimeout(retryTimer)
 try{
  const prepared=pendingChannel
  pendingChannel=null
  el('serviceInfo').hidden=true
  channel=(await connectViewer(prepared)).session
  authenticatedServer=true
  statusText('En línea',true)
  btn.textContent='Iniciando sesión…'
  const user=await request('login',{username:username.trim(),password})
  if(!user.member||user.canAdmin)throw Error('Se necesita una cuenta de espectador.')
  loggedIn=true
  login.reset()
  attachPlayer(channel)
  btn.textContent='Cargando películas…'
  el('serviceInfo').textContent='Sesión iniciada. Estamos cargando tu catálogo.'
  el('serviceInfo').hidden=false
  await showAccount(user)
 }catch(err){
  if(channel)SxCanal.request(channel,'logout',{}).then(r=>r.body?.cancel()).catch(()=>{})
  channel=null
  attachedWorker=null
  el('serviceInfo').hidden=true
  if(!authenticatedServer){notAvailable();msg.textContent=''}
  else if(loggedIn){
   msg.textContent='Tu usuario y contraseña son correctos. No se pudo cargar el catálogo. Vuelve a iniciar sesión.'
   retryAccess()
  }else{
   msg.textContent=err.message||'No se pudo iniciar sesión.'
   retryAccess()
  }
 }finally{btn.disabled=false;btn.textContent='Iniciar sesión'}
}

async function showAccount(user){
 session=user
 await load()
 $('#account').innerHTML=avatar(user.profiles[0])+icon('down')
 $('#account').title=user.profiles[0].name+' · Mi cuenta'
 $('#access').hidden=true
 $('main').hidden=false;$('nav').hidden=false;$('.tools').hidden=false
 $('header .status').hidden=true
 statusText('Sesión de '+user.profiles[0].name,true)
 window.scrollTo(0,0)
}
$('#auth').onsubmit=enter
$('#enter').disabled=false
$('#reveal').onclick=()=>{
 const input=$('#passcode'),visible=input.type==='password'
 input.type=visible?'text':'password'
 $('#reveal').textContent=visible?'Ocultar':'Mostrar'
 $('#reveal').setAttribute('aria-label',visible?'Ocultar contraseña':'Mostrar contraseña')
}
function avatar(p){return '<span class="avatar c'+(Math.abs(p.id)%4)+'">'+esc(p.name[0].toUpperCase())+'</span>'}
function profiles(){
 showModal('<div class="label">Mi cuenta</div><h2>'+esc(session.profiles[0].name)+'</h2><p>Tu lista y tu progreso se guardan en tu cuenta de espectador.</p><div class="accountActions"><button data-install class="install" hidden>Instalar Sxmedia</button><button id="logout">'+icon('leave')+'Cerrar sesión</button></div>')
 installButtons()
 $('#logout').onclick=async()=>{
  $('#logout').disabled=true
  try{await request('logout',{})}catch{}
  channel=null;location.replace('./')
 }
}
window.addEventListener('pageshow',e=>{if(e.persisted&&channel)location.reload()})

async function load(force=false){
 const data=await request('library')
 if(session.profile!==data.profile){location.reload();return}
 items=data.items;scanErrors=data.errors
 const personal=items.filter(x=>x.kind!=='demo')
 const pool=personal.length?personal:items
 feature=[...pool.filter(x=>x.cover),...pool.filter(x=>!x.cover)].slice(0,6)
 if(index>=feature.length)index=0
 render()
}
function showModal(html){
 $('#contents').innerHTML=html
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}

async function update(){
 try{await load(true);modal.close();notice(scanErrors?'Hay carpetas que no se pudieron leer.':'Catálogo actualizado · '+items.filter(x=>x.kind!=='demo').length+' videos propios')}
 catch(e){notice(e.message)}
}
function go(where,series=''){
 page=where;seriesName=series;$('#query').value='';$('#searchbar').hidden=true
 render();window.scrollTo({top:0})
}
function saveButton(x,compact=false){
 const txt=x.saved?'Quitar de mi lista':'Agregar a mi lista'
 return '<button data-save="'+x.id+'" class="'+(compact?'icon save':'secondary')+'" title="'+txt+'" aria-label="'+txt+'" aria-pressed="'+!!x.saved+'">'+icon(x.saved?'check':'plus')+(compact?'':'Mi lista')+'</button>'
}
function hero(){
 const x=feature[index],h=$('#hero')
 h.hidden=!x||page!=='inicio'||!$('#searchbar').hidden
 if(h.hidden){h.innerHTML='';return}
 const info=[x.genre||x.series||x.collection||'Mi biblioteca',x.duration?time(x.duration):'',x.ext].filter(Boolean)
 const dots=feature.map((f,i)=>'<button data-slide="'+i+'" aria-label="Mostrar '+esc(fullTitle(f))+'" aria-pressed="'+(i===index)+'"></button>').join('')
 h.innerHTML='<div class="backdrop art" style="'+artwork(x)+'"></div><div class="copy"><div class="label">'+(x.kind==='demo'?'Corto de muestra':x.kind==='pelicula'?'Película destacada':'Episodio destacado')+
 '</div><h1 class="'+(x.kind==='demo'?'special ':'')+(x.title.length>12?'long':'')+'">'+esc(x.title)+'</h1><div class="meta">'+info.map(v=>'<span>'+esc(v)+'</span>').join('')+'</div>'+
 (x.description?'<p>'+esc(x.description)+'</p>':'')+
 '<div class="buttons"><button class="primary" data-play="'+x.id+'">'+icon('play')+(x.at?'Continuar':'Reproducir')+'</button>'+saveButton(x)+'</div></div>'+
 (feature.length>1?'<div class="slides"><button class="arrow" data-slide="'+((index+feature.length-1)%feature.length)+'" aria-label="Anterior">'+icon('prev')+'</button>'+dots+'<button class="arrow" data-slide="'+((index+1)%feature.length)+'" aria-label="Siguiente">'+icon('next')+'</button></div>':'')
}
function card(x,group=false){
 const caption=group?x.series:fullTitle(x)
 const episodes=group?items.filter(v=>showKey(v)===showKey(x)).length:0
 const info=group?episodes+(episodes===1?' episodio':' episodios'):[x.kind==='demo'?x.genre:x.ext,x.duration?time(x.duration):'',x.watched?'Visto':''].filter(Boolean).join('  ·  ')
 const pct=x.at?Math.min(100,100*x.at/x.duration):0
 const action=group?'data-series':'data-play'
 return '<article><button class="tile" '+action+'="'+x.id+'" aria-label="'+(group?'Abrir ':'Reproducir ')+esc(caption)+'"><span class="thumb art" style="'+artwork(x)+'">'+
 (!x.cover||!canPlay()?'<span class="fallback">'+esc(caption)+'</span>':'')+
 '<span class="hover">'+icon(group?'next':'play')+'</span>'+
 (pct&&!group?'<span class="progress"><i style="width:'+pct+'%"></i></span>':'')+'</span><b>'+esc(caption)+'</b><small>'+esc(info)+'</small></button>'+(group?'':saveButton(x,true))+'</article>'
}
function row(title,values,group=false,grid=false,link=''){
 if(!values.length)return ''
 return '<section class="row"><div class="rowtop"><h2>'+esc(title)+'</h2>'+(link?'<button data-page="'+link+'">Ver todo '+icon('next')+'</button>':'')+'</div><div class="'+(grid?'grid':'rail')+'">'+values.map(x=>card(x,group)).join('')+'</div></section>'
}
function empty(title,desc,button=false){
 return '<section class="empty">'+icon(button?'folder':'list')+'<h2>'+esc(title)+'</h2><p>'+esc(desc)+'</p>'+(button?'<button class="secondary" data-help>Agregar videos</button>':'')+'</section>'
}
function render(){
 $$('nav button').forEach(b=>b.setAttribute('aria-current',b.dataset.page===page&&$('#searchbar').hidden?'page':'false'))
 hero()
 const movies=items.filter(x=>x.kind==='pelicula'),series=items.filter(x=>x.kind==='serie'),demos=items.filter(x=>x.kind==='demo')
 const shows=Array.from(new Map(series.map(x=>[showKey(x),x])).values())
 const recent=items.filter(x=>x.at>0).sort((a,b)=>b.updated-a.updated)
 const favorites=items.filter(x=>x.saved)
 const rows=$('#rows');let html=''
 rows.classList.toggle('below',!$('#hero').hidden)
 if(!$('#searchbar').hidden){
  const q=fold($('#query').value.trim())
  html=row(q?'Resultados':'Todo el catálogo',items.filter(x=>fold(fullTitle(x)+' '+(x.genre||'')+' '+(x.collection||'')).includes(q)),false,true)||empty('Sin resultados','Prueba con otro título.',false)
 }else if(page==='inicio'){
  html=row('Seguir viendo',recent)+row('Películas',movies.slice(0,12),false,false,'pelicula')+row('Series',shows.slice(0,12),true,false,'serie')+row('Mi lista',favorites.slice(0,12),false,false,'lista')+row('Cortos de muestra',demos)
  const collections=[...new Set(items.map(x=>x.collection).filter(Boolean))]
  for(const name of collections){
   for(const pool of [movies,shows]){
    const group=pool.filter(x=>x.collection===name)
    if(group.length===pool.length&&fold(name)===fold(pool===movies?'Películas':'Series'))continue
    if(group.length)html+=row(name,group.slice(0,14),group[0].kind==='serie',false,'group-'+group[0].id)
   }
  }
  if(!movies.length&&!shows.length)html+=empty('Tu biblioteca está vacía','Todavía no hay videos compartidos para esta cuenta.',false)
 }else if(page.startsWith('group-')){
  const name=byId(page.slice(6))?.collection
  const group=(byId(page.slice(6))?.kind==='serie'?shows:movies).filter(x=>name&&x.collection===name)
  html='<button class="secondary" data-page="inicio">'+icon('back')+'Inicio</button>'+(row(name,group,group[0]?.kind==='serie',true)||empty('Sin videos','Actualiza el catálogo.',false))
 }else if(page==='lista'){
  html=row('Mi lista',favorites,false,true)||empty('Tu lista está vacía','Pulsa + en una portada para guardarla aquí.',false)
 }else if(page==='serie'&&seriesName){
  const episodes=series.filter(x=>showKey(x)===seriesName).sort(sortEpisodes)
  html='<button class="secondary" data-page="serie">'+icon('back')+'Series</button>'+(row(episodes[0]?.series,episodes,false,true)||empty('Serie no disponible','Revisa la carpeta y actualiza el catálogo.'))
 }else{
  html=row(pages[page],page==='serie'?shows:movies,page==='serie',true)||empty('Aún no hay '+pages[page].toLowerCase(),'Prueba con otra sección del catálogo.')
 }
 rows.innerHTML=html
 
}


async function toggle(x){
 try{
  const state=await request('state',{id:x.id,saved:!x.saved,viewer:session.profile})
  x.saved=state.saved
  const rails=Array.from($$('.rail')).map(r=>[r.parentElement.querySelector('h2').textContent,r.scrollLeft])
  render();$$('.rail').forEach(r=>r.scrollLeft=rails.find(([name])=>name===r.parentElement.querySelector('h2').textContent)?.[1]||0)
  notice(x.saved?'Agregado a Mi lista':'Quitado de Mi lista')
 }catch(e){notice(e.message)}
}
let lastSave=0,nextEpisode=null,started=false
function persist(ended=false){
 if(compatible||!playing||!started||!Number.isFinite(video.duration)||!video.duration)return
 const duration=video.duration,at=ended?duration:Math.min(duration,video.currentTime)
 const x=playing
 lastSave=Date.now()
 Object.assign(x,{at:at>=duration*.97?0:at,duration,updated:lastSave,watched:at>=duration*.97})
 request('state',{id:x.id,viewer:session.profile,at,duration}).catch(e=>notice(e.message))
}
let compatible=false
function play(x,convert=['MKV','AVI'].includes(x.ext)){
 if(!canPlay()){
  if(channel)attachPlayer(channel)
  showModal('<h2>Activa el reproductor</h2><p>Abre Sxmedia en Chrome, Edge, Firefox o Safari, permite los datos del sitio y vuelve a intentarlo.</p>')
  return
 }
 if(playing)persist()
 playing=x;started=false;lastSave=Date.now()
 const episodes=items.filter(v=>v.series&&showKey(v)===showKey(x)).sort(sortEpisodes)
 nextEpisode=episodes[episodes.indexOf(x)+1]||null
 $('#playerror').hidden=true;$('#next').hidden=true
 $('#now').textContent=fullTitle(x);video.replaceChildren()
 compatible=!!(x.compat&&convert)
 $('#compat').hidden=!x.compat
 $('#compat').textContent=compatible?'Volver al original':'Modo compatible'
 if(compatible)$('#now').textContent+=' · Conversión en vivo desde el inicio'
 video.src=mediaAddress((compatible?'compatible/':'video/')+x.id)
 if(x.sub){const track=document.createElement('track');Object.assign(track,{kind:'subtitles',label:'Español',srclang:'es',src:mediaAddress('sub/'+x.id),default:true});video.append(track)}
 if(!player.open)player.showModal()
 showControls()
 video.play().catch(()=>{})
}
video.onloadedmetadata=()=>{
 if(!compatible&&playing?.at&&playing.at<video.duration)video.currentTime=playing.at
 started=true
}
video.ontimeupdate=()=>{if(!video.paused&&Date.now()-lastSave>5000)persist()}
video.onpause=()=>{if(!video.ended)persist();showControls()}
video.onended=()=>{persist(true);$('#next').hidden=!nextEpisode;showControls()}
video.onplay=()=>{$('#next').hidden=true;showControls()}
video.onerror=()=>{
 if(playing?.compat&&!compatible){play(playing,true);return}
 if(playing)$('#playerror').hidden=false
}
$('#compat').onclick=()=>{if(playing)play(playing,!compatible)}
$('#next').onclick=()=>{if(nextEpisode)play(nextEpisode)}
function showControls(){
 clearTimeout(hideTimer);player.classList.remove('playing')
 if(!video.paused)hideTimer=setTimeout(()=>player.classList.add('playing'),2900)
}
player.onpointermove=player.onpointerdown=showControls
player.onclose=()=>{persist();playing=null;started=false;video.pause();video.removeAttribute('src');video.replaceChildren();video.load();render()}
window.addEventListener('pagehide',()=>persist())
document.addEventListener('visibilitychange',()=>{if(document.hidden)persist()})
$$('.back').forEach(b=>b.onclick=()=>player.close())
$('#brand').onclick=()=>{if(session?.profile)go('inicio')}
$('#account').onclick=profiles
$('#update').onclick=update
$('.dismiss').onclick=()=>modal.close()
$('#search').onclick=()=>{$('#searchbar').hidden=false;$('#query').focus();render();window.scrollTo(0,0)}
$('#query').oninput=render
$('#closeQuery').onclick=()=>go(page,seriesName)
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return
 const d=b.dataset
 if(d.install!==undefined)installApp()
 else if(d.page)go(d.page)
 else if(d.slide!==undefined){index=+d.slide;hero();}
 else if(d.play)play(byId(d.play))
 else if(d.save)toggle(byId(d.save))
 else if(d.series)go('serie',showKey(byId(d.series)))
})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!player.open&&!modal.open&&!$('#searchbar').hidden)go(page,seriesName)
 if(e.key===' '&&player.open&&e.target===player){e.preventDefault();video.paused?video.play():video.pause()}
})
window.addEventListener('scroll',()=>$('header').classList.toggle('scrolled',scrollY>30),{passive:true})

accessReady()
