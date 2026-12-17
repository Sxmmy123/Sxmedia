'use strict'
// Sxmedia TV usa las dos sesiones de espectador. El QR solo contiene el PIN.
window.SxTV=(()=>{
 const lounge=location.hash==='#television'||/Android.+(?:Android TV|SmartTV|AFT\w+|GoogleTV|\bTV\b)/i.test(navigator.userAgent)
 if(lounge)document.documentElement.classList.add('sx-lounge')
 let pin=''
 function readCode(){
  const match=/^#tv=([0-9]{6})$/.exec(location.hash)
  if(!match)return false
  pin=match[1]
  history.replaceState(null,'',location.pathname+location.search)
  return true
 }
 readCode()
 const icon='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><rect x="2" y="4" width="20" height="14" rx="2"/><path d="M8 21h8M12 18v3"/></svg>'
 function create({request,viewer,canSend,notice,library,report,apply,openRemote,pauseHere}){
  let sender=null,receiver=null,timer
  const button=document.createElement('button')
  button.id='sx-tv-hub'
  button.innerHTML=icon+'<span>TV</span>'
  document.querySelector('#search').before(button)
  const hub=document.createElement('dialog')
  hub.id='sx-tv-pair'
  hub.setAttribute('aria-labelledby','sx-tv-head')
  document.body.append(hub)
  const call=(action,extra)=>request('family',{action,...extra})
  function update(){
   button.hidden=!canSend()
   button.classList.toggle('linked',!!(sender||receiver))
   const label=sender?'Controlar TV':receiver?'TV vinculada':lounge?'Recibir en TV':'Vincular TV'
   button.title=label
   button.setAttribute('aria-label',label)
   button.querySelector('span').textContent=receiver?'Vinculada':sender?'Control TV':lounge?'Recibir en TV':'TV'
  }
  function forget(link){
   if(receiver===link){receiver=null;clearTimeout(timer)}
   if(sender===link)sender=null
   update()
  }
  async function disconnect(){
   const session=sender||receiver
   if(!session)return
   forget(session)
   await call('endTV',{link:session.link}).catch(()=>{})
  }
  function reset(){
   hub.close()
   if(receiver||sender)disconnect()
   update()
  }
  function assertSession(session){
   if(!session||session.profile!==viewer()||!canSend()||session!==sender&&session!==receiver)
    throw Object.assign(Error('Vuelve a vincular la TV.'),{status:404})
  }
  async function action(session,name,body={}){
   assertSession(session)
   try{
    const result=await call(name,{link:session.link,...body})
    assertSession(session)
    return result
   }catch(e){
    if([401,403,404,409].includes(e.status)){
     forget(session)
     notice('El control de TV se desconectó. Puedes vincularlo otra vez.')
    }
    throw e
   }
  }
  function linked(){return !!sender&&sender.profile===viewer()&&canSend()}
  async function queryStatus(link){
   const info=await action(link,'statusTV')
   if(info.state){
    const movie=library.find(info.state.id)
    info.state.title=movie?(movie.series?movie.series+' · ':'')+movie.title:'En tu TV'
    library.art(movie)
   }
   return info
  }
  function status(){
   const link=sender
   if(!link)return Promise.reject(Error('Vuelve a vincular la TV.'))
   if(!link.read)link.read=queryStatus(link).finally(()=>{link.read=null})
   return link.read
  }
  function command(op,value){return action(sender,'commandTV',{op,value})}
  function startSender(link,profile){
   if(!link||profile!==viewer())throw Error('Vuelve a vincular el mismo perfil.')
   sender={link,profile}
   update()
  }
  async function send(code,id,at){
   const profile=viewer()
   if(!linked()){
    const result=await call('cast',{code,id,at,remote:true})
    if(!result.link){pauseHere(id);return {remote:false}}
    startSender(result.link,profile)
   }else await action(sender,'commandTV',{op:'load',id,at})
   const current=sender
   // La selección puede llegar antes de que la TV haya almacenado el primer fotograma.
   // El teléfono continúa hasta que la TV confirma que el video está en marcha.
   const started=Date.now()
   async function confirm(){
    if(sender!==current)return
    let info
    try{info=await status()}catch{}
    if(sender!==current)return
    if(info?.state?.id===id&&info.state.playing){pauseHere(id);return}
    if(Date.now()-started<24000)setTimeout(confirm,1200)
    else notice('Comprueba la TV. Si lo pide, pulsa Reproducir en su mando.')
   }
   setTimeout(confirm,800)
   return {remote:true}
  }
  async function receiveLoop(session){
   if(receiver!==session)return
   let delay=1050
   try{
    const r=await action(session,'reportTV',{ack:session.ack,state:report()})
    for(const cmd of r.commands||[]){
     if(session!==receiver||cmd.seq<=session.ack)continue
     try{await apply(cmd,()=>session===receiver)}
     catch(e){notice(e.message||'No se pudo aplicar la orden.')}
     if(session!==receiver)return
     session.ack=cmd.seq
     delay=160
    }
   }catch(e){
    if(receiver!==session)return
    if(e.status===400){forget(session);notice('Vuelve a vincular el televisor.');return}
    delay=e.status===429?8000:3000
   }
   if(receiver===session)timer=setTimeout(()=>receiveLoop(session),delay)
  }
  function accept(link){
   if(!link)return
   if(receiver||sender)disconnect()
   receiver={link,profile:viewer(),ack:0}
   update()
   notice('Celular vinculado. Elige una película desde Sxmedia.')
   receiveLoop(receiver)
  }
  function prompt(){
   if(!canSend()||hub.open||document.querySelector('#player').open)return
   if(sender){openRemote();return}
   if(lounge&&!pin&&!receiver){library.receiveTV();return}
   hub.innerHTML='<section><div class="tv-pair-icon">'+icon+'</div><button type="button" id="sx-tv-x" aria-label="Cerrar">×</button>'+
    '<h2 id="sx-tv-head">'+(receiver?'Celular vinculado':'Vincular TV')+'</h2>'+
    (receiver?'<p>Este televisor recibe órdenes del celular. Puedes quitar el control y seguir viendo la película.</p><button type="button" id="sx-tv-unpair">Desvincular celular</button>':
     '<p>En el televisor, abre Sxmedia con el mismo perfil y elige <b>Recibir en TV</b>.</p>'+
     '<form><label for="sx-pair-pin">Código de la TV</label><input id="sx-pair-pin" type="text" inputmode="numeric" pattern="[0-9]{6}" autocomplete="off" maxlength="6" placeholder="000000" required>'+
     '<button type="submit">Vincular TV</button></form><p role="alert"></p><button type="button" id="sx-tv-receive">Recibir en TV</button>')+'</section>'
   hub.querySelector('#sx-tv-x').onclick=()=>{pin='';hub.close()}
   hub.oncancel=()=>{pin=''}
   if(receiver){
    hub.querySelector('#sx-tv-unpair').onclick=()=>{hub.close();disconnect()}
    hub.showModal()
    return
   }
   const form=hub.querySelector('form'),input=form.querySelector('input')
   const submit=form.querySelector('button'),msg=hub.querySelector('[role=alert]')
   input.value=pin
   hub.querySelector('#sx-tv-receive').onclick=()=>{hub.close();pin='';library.receiveTV()}
   form.onsubmit=async e=>{
    e.preventDefault()
    if(submit.disabled)return
    const profile=viewer()
    submit.disabled=true
    msg.textContent='Conectando…'
    try{
     const result=await call('pair',{code:input.value})
     if(!hub.open||viewer()!==profile){
      if(result.link)call('endTV',{link:result.link}).catch(()=>{})
      return
     }
     startSender(result.link,profile)
     pin=''
     hub.close()
     notice('TV vinculada. Elige una película para enviarla.')
    }catch(e){msg.textContent=e.message}
    finally{submit.disabled=false}
   }
   hub.showModal()
   ;(pin?submit:input).focus()
  }
  button.onclick=prompt
  const house=document.querySelector('#house')
  function offer(){
   update()
   if(pin&&canSend()&&!house?.open&&!document.querySelector('#player').open)prompt()
  }
  house?.addEventListener('close',offer)
  window.addEventListener('hashchange',()=>{if(readCode())offer()})
  update()
  return {accept,offer,reset,linked,status,command,disconnect,send,
   load:(id,at)=>action(sender,'commandTV',{op:'load',id,at})}
 }
 return {create,lounge}
})()

// Navegación espacial con las flechas del mando. El reproductor y el selector de perfiles
// ya tienen sus propias teclas, y los campos conservan sus controles de edición.
if(window.SxTV.lounge){
 document.addEventListener('keydown',event=>{
  if(event.defaultPrevented||event.ctrlKey||event.metaKey||event.altKey)return
  if(document.querySelector('#player[open],#house[open]'))return
  const current=document.activeElement,dialog=document.querySelector('dialog[open]')
  if(event.key==='Escape'&&!dialog&&!document.querySelector('#searchbar:not([hidden])')){
   document.querySelector('#brand')?.click()
   return
  }
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return
  const horiz=['ArrowLeft','ArrowRight'].includes(event.key)
  if(current?.matches('select,textarea')||horiz&&current?.matches('input'))return
  const candidates=[...(dialog||document).querySelectorAll('button:not([disabled]),input:not([disabled]),a[href],select:not([disabled])')]
   .filter(el=>el.getClientRects().length&&getComputedStyle(el).visibility==='visible')
  const target=current?.getBoundingClientRect(),dir=['ArrowRight','ArrowDown'].includes(event.key)?1:-1
  let next=null,best=Infinity
  if(!candidates.includes(current))next=dialog?candidates[0]:document.querySelector('#sx-tv-hub:not([hidden])')||candidates[0]
  else for(const el of candidates){
   if(el===current)continue
   const r=el.getBoundingClientRect()
   if(!horiz&&(r.left<0||r.left+r.width*.5>innerWidth))continue
   const dx=r.left+r.width/2-target.left-target.width/2,dy=r.top+r.height/2-target.top-target.height/2
   const along=dir*(horiz?dx:dy),across=Math.abs(horiz?dy:dx)
   if(along<4)continue
   const distance=along+across*3
   if(distance<best){best=distance;next=el}
  }
  if(!next)return
  event.preventDefault()
  next.focus({preventScroll:true})
  if(!next.closest('header'))next.scrollIntoView({block:'nearest',inline:'nearest'})
 })
}
