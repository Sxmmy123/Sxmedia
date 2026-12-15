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
let session,items=[],timeout,scanErrors=0,catalog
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
  if(typeof c.url!=='string'||!/^https:\/\/(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.){2}ts\.net$/.test(c.url))return ''
  return c.url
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
   catalog?.watch()
  }
 }catch{}
}
function startWorker(){
 if(!('serviceWorker' in navigator))return Promise.resolve(false)
 navigator.serviceWorker.addEventListener('controllerchange',()=>{
  attachedWorker=null
  if(channel)attachPlayer(channel)
 })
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
let restoring=false,remembered=!!window.SxTab?.current()
function forgetSession(){
 remembered=false
 return window.SxTab?.forget()
}
function sessionScreen(active,offline=false){
 el('auth').hidden=active
 $('#access .intro h1').textContent=active?'Continuar en Sxmedia':'Iniciar sesión'
 $('#access .intro p').textContent=active?(offline?'No pudimos conectar con tu PC. Volveremos a intentarlo en 20 segundos.':'Recuperando tu sesión…'):'Entra con tu cuenta para continuar donde te quedaste.'
 el('sessionActions').hidden=!offline
}
async function restoreSession(){
 restoring=true
 sessionScreen(true)
 el('serviceInfo').hidden=true
 statusText('Comprobando sesión…',false)
 try{
  const previous=await window.SxTab.read(serverKey)
  if(!previous)throw Object.assign(Error(),{status:401})
  const site=await directory()||await directory(true)
  if(!site)throw Error()
  channel={site,...previous}
  const user=await request('session')
  if(!user.member||user.canAdmin||!user.profile||user.profiles?.length!==1)throw Object.assign(Error(),{status:401})
  attachPlayer(channel)
  await showAccount(user)
 }catch(e){
  channel=attachedWorker=null
  if([400,401,403].includes(e.status)){
   forgetSession()
   sessionScreen(false)
   $('.err').textContent='Tu sesión terminó. Vuelve a iniciar sesión.'
  }else{
   statusText('Sin conexión',false)
   sessionScreen(true,true)
   retryAccess()
  }
 }finally{restoring=false}
 if(!channel&&!remembered)accessReady()
}
el('resume').onclick=()=>accessReady()
el('changeUser').onclick=()=>{
 if(restoring)return
 forgetSession()
 sessionScreen(false)
 accessReady()
}
function retryAccess(){
 clearTimeout(retryTimer)
 if(!channel)retryTimer=setTimeout(accessReady,20000)
}
function notAvailable(){
 pendingChannel=null
 statusText('Sin conexión',false)
 el('serviceInfo').hidden=false
 el('serviceInfo').textContent='La biblioteca está sin conexión. Todavía no se comprobó tu contraseña. Volveremos a intentarlo en 20 segundos.'
 retryAccess()
}
async function accessReady(){
 if(restoring||channel||el('enter').disabled)return
 const tick=++readyCheck
 clearTimeout(retryTimer)
 if(remembered)return restoreSession()
 if(document.hidden)return retryAccess()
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
window.addEventListener('offline',()=>{if(!channel&&!remembered)notAvailable()})
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!channel&&(!pendingChannel||Date.now()-pendingChannel.time>50000))accessReady()})
async function request(path,body){
 if(!channel)throw Error('Inicia sesión para continuar.')
 const active=channel
 function failure(status,message){
  if(status===401&&path!=='login'&&path!=='logout'&&!restoring&&channel===active){
   forgetSession()
   channel=null
   location.reload()
  }
  return Object.assign(Error(message),{status})
 }
 let r
 try{
  r=await SxCanal.request(channel,path==='scan'?'library':path,body,null,false,AbortSignal.timeout(path==='library'?90000:25000))
 }catch(err){
  throw failure(err.status,err.status===400?'Usa una cuenta de espectador.':'Se perdió la conexión con el servidor. Vuelve a intentarlo.')
 }
 const data=await r.json()
 if(!r.ok){
  throw failure(r.status,data.error||'El servidor no pudo completar la operación.')
 }
 return data
}
async function enter(e){
 e.preventDefault()
 const login=el('auth'),btn=el('enter'),msg=document.querySelector('.err')
 if(btn.disabled||restoring||remembered||channel)return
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
  remembered=!!await window.SxTab?.save(channel,serverKey)
  await showAccount(user)
  if(!remembered)notice('El navegador no permite conservar la sesión al recargar.')
 }catch(err){
  forgetSession()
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
 catalog.watch()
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
  const cleared=forgetSession()
  try{await Promise.all([cleared,request('logout',{})])}catch{}
  channel=null;location.replace('./')
 }
}
window.addEventListener('pageshow',e=>{if(e.persisted&&channel)location.reload()})

async function load(force=false){
 const data=await request('library')
 if(session.profile!==data.profile)throw Object.assign(Error('El perfil cambió. Vuelve a iniciar sesión.'),{status:401})
 items=data.items;scanErrors=data.errors
 setupCatalog()
 catalog.load(items,!force)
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

function setupCatalog(){
 if(catalog)return
 const address=mediaAddress
 const available=canPlay
 function play(x,reset=false){
  if(!available()){
   if(channel)attachPlayer(channel)
   showModal('<h2>Activando el reproductor</h2><p>Vuelve a intentarlo en unos segundos. Si continúa el problema, permite los datos del sitio y actualiza la página.</p>')
   return
  }
  watch.play(x,catalog.next(x),reset)
 }
 const watch=window.SxWatch.create({address,request,notice,viewer:()=>session.profile,
  onReturn:next=>next?play(next):catalog.refresh()})
 catalog=window.SxCatalog.create({address,canPlay:available,play,request,session:()=>session,notice,showModal,icon,esc})
}
$('#account').onclick=profiles

$('#update').onclick=update
$('.dismiss').onclick=()=>modal.close()
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return
 const d=b.dataset
 if(d.install!==undefined)installApp()

})
window.addEventListener('scroll',()=>$('header').classList.toggle('scrolled',scrollY>30),{passive:true})

accessReady()
