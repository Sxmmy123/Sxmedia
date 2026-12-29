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

// Cada fila tiene una posición propia. Se guardan identificadores, nunca nodos de una vista anterior.
if(window.SxTV.lounge)window.SxRemote=(()=>{
 const $=s=>document.querySelector(s)
 const root=document.documentElement,main=$('main'),rows=$('#rows'),query=$('#query')
 const menu=document.createElement('aside')
 menu.id='sx-remote-nav'
 menu.setAttribute('aria-label','Menú de Sxmedia')
 const choices=[
  ['#search','Buscar','M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6'],
  ['inicio','Inicio','M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z'],
  ['pelicula','Películas','M3 10h18v10H3zM3 10 2 5l18-3 1 5zM8 5l3 3m3-4 3 3'],
  ['serie','Series','M2 4h20v13H2zM8 21h8M10 8l4 2.5-4 2.5z'],
  ['carpetas','Carpetas','M2 6a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2zM3 10h18'],
  ['lista','Mi lista','M6 3h12v18l-6-4-6 4z'],
  ['#sx-tv-hub','Recibir en TV','M3 9V4h18v15h-6M3 13a7 7 0 0 1 7 7M3 17a3 3 0 0 1 3 3M3 20h.1'],
  ['#update','Actualizar catálogo','M20 11a8 8 0 1 0-1 5M20 5v6h-6'],
  ['#account','Mi cuenta','M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0z']
 ]
 menu.innerHTML=choices.map(([id,name,path])=>'<button data-tv="'+id+'" aria-label="'+name+'">'+
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.85"><path d="'+path+'"/></svg><span>'+name+'</span></button>').join('')
 document.body.append(menu)
 // La cuenta también aparece en el menú plegado. Cada dibujo necesita sus propios degradados.
 const account=$('#account'),profileButton=menu.querySelector('[data-tv="#account"]')
 function syncAvatar(){
  const face=account.querySelector('[data-avatar]')
  if(!face||!window.SxFamily||profileButton.firstElementChild.dataset.avatar===face.dataset.avatar)return
  profileButton.firstElementChild.outerHTML=window.SxFamily.avatar({avatar:Number(face.dataset.avatar)})
 }
 new MutationObserver(syncAvatar).observe(account,{childList:true})
 syncAvatar()
 const logo=$('#brand img').cloneNode()
 logo.id='sx-tv-logo'
 main.prepend(logo)
 const source=id=>id.startsWith('#')?$(id):$('header nav [data-page="'+id+'"]')
 const currentMenu=()=>menu.querySelector('[aria-current="page"]:not([hidden])')||menu.querySelector('[data-tv="inicio"]')
 const expanded=()=>menu.classList.contains('expanded')
 const focus=el=>el?.focus({preventScroll:true})
 const openDialog=()=>$('#player[open]')||$('dialog[open]')
 const stack=[]
 let viewState,position,restorePosition,lines=[],replace=false
 const blank=()=>({line:0,index:0,selected:new Map()})
 function reset(){
  stack.length=0
  viewState=restorePosition=null
  position=blank()
  lines=[]
  menu.classList.remove('expanded')
 }
 reset()
 function syncMenu(){
  for(const button of menu.children){
   const id=button.dataset.tv,control=source(id)
   button.hidden=!control||control.hidden
   button.setAttribute('aria-current',id===(viewState?.state.search?'#search':viewState?.active)?'page':'false')
   if(id==='#sx-tv-hub'&&control){
    button.lastChild.textContent=control.title
    button.setAttribute('aria-label',control.title)
   }
  }
 }
 function openMenu(){
  syncMenu()
  menu.classList.add('expanded')
  focus(currentMenu())
 }
 function resume(){
  menu.classList.remove('expanded')
  if(!viewState||main.hidden||openDialog())return
  const group=lines[position.line]||lines[0]
  const target=group?.[position.index]||group?.[0]
  if(!target){openMenu();return}
  if(document.activeElement!==target)focus(target)
  else mark(target)
 }
 menu.onclick=e=>{
  const item=e.target.closest('button')
  if(!item)return
  const id=item.dataset.tv
  if(!id.startsWith('#')){
   if(viewState?.state.page===id&&!viewState.state.search){resume();return}
   stack.length=0
   replace=true
  }
  if(id==='#search'&&viewState?.state.search){
   menu.classList.remove('expanded')
   focus(query)
   return
  }
  if(id.startsWith('#')&&id!=='#search')resume()
  else menu.classList.remove('expanded')
  source(id)?.click()
 }
 function buildLines(){
  lines=[]
  const add=buttons=>{if(buttons.length)lines.push(buttons)}
  if(!$('#searchbar').hidden)add([query,$('#closeQuery')])
  for(const block of rows.querySelectorAll('.sx-toolbar,.tv-seasons,.sx-season-resume,.sx-grid,.sx-rail,.sx-folders,.empty')){
   if(block.matches('.sx-rail,.sx-grid,.sx-folders')){
    const buttons=[...block.querySelectorAll('.sx-tile,.sx-folder,.sx-all')]
    const columns=block.matches('.sx-rail')?buttons.length:getComputedStyle(block).gridTemplateColumns.split(' ').length
    for(let i=0;i<buttons.length;i+=columns)add(buttons.slice(i,i+columns))
    if(block.matches('.sx-folders')){
     const more=block.closest('.sx-row')?.querySelector('.sx-all')
     if(more&&buttons.length)lines.at(-1).push(more)
    }
   }else if(block.matches('button'))add([block])
   else add([...block.querySelectorAll('button,select')].filter(b=>!b.hidden&&!b.disabled))
  }
 }
 const token=el=>el.id||el.dataset.play||el.dataset.series||el.dataset.page||el.dataset.saga||el.dataset.part||''
 function remember(){
  const line=lines[position.line],button=line?.[position.index]
  if(!button)return
  position.id=token(button)
  position.row=button.closest('[data-row]')?.dataset.row
 }
 function restore(){
  if(main.hidden||!viewState)return
  buildLines()
  const part=rows.querySelector('.tv-seasons [aria-pressed=true]')
  if(part)alignRail(part.parentElement,part)
  let button
  if(position.id)button=lines.flat().find(el=>token(el)===position.id&&el.closest('[data-row]')?.dataset.row===position.row)
  if(!button&&position.initial){
   button=viewState.state.search?query:rows.querySelector('.sx-season-resume,.sx-tile,.sx-folder')||lines[0]?.[0]
  }
  if(button){
   const i=lines.findIndex(group=>group.includes(button))
   if(i>=0){position.line=i;position.index=lines[i].indexOf(button)}
  }
  position.initial=false
  if(!openDialog()&&!expanded())resume()
 }
 function view(next){
  const old=viewState?.state,now=next.state
  const moved=!old||old.page!==now.page||old.search!==now.search
  if(restorePosition){
   position=restorePosition
   restorePosition=null
  }else if(moved||!next.keep){
   if(moved&&old&&!replace){
    if(old.search&&!now.search&&old.page===now.page&&stack.length)position=stack.pop().position
    else{
     stack.push({view:viewState,position})
     position={...blank(),initial:true}
    }
   }else position={...blank(),initial:true}
  }
  replace=false
  viewState=next
  root.classList.toggle('sx-tv-home',next.home)
  if(next.home)for(const row of rows.querySelectorAll('.sx-row')){
   const rail=row.querySelector('.sx-rail'),all=row.querySelector('.sx-all')
   if(rail&&all)rail.append(all)
   const count=document.createElement('span')
   count.className='tv-counter'
   row.querySelector('.sx-heading')?.append(count)
  }
  if(moved||!next.keep)rows.scrollTop=0
  syncMenu()
  restore()
 }
 function alignRail(rail,card){
  const style=getComputedStyle(rail),left=parseFloat(style.paddingLeft),right=parseFloat(style.paddingRight)
  const x=card.getBoundingClientRect().left-rail.getBoundingClientRect().left
  if(x<left-1)rail.scrollLeft+=x-left
  else if(x+card.offsetWidth>rail.clientWidth-right+1)rail.scrollLeft+=x+card.offsetWidth+right-rail.clientWidth
 }
 function align(button){
  const rail=button.closest('.sx-rail,.tv-seasons'),row=button.closest('.sx-row')
  if(rail)alignRail(rail,button.closest('.sx-card')||button)
  if(viewState.home&&row){
   rows.scrollTop=row.offsetTop
  }else if(rows.contains(button)){
   const r=button.getBoundingClientRect(),box=rows.getBoundingClientRect(),gap=innerHeight*.075
   if(position.line===0||button.closest('.sx-toolbar,.tv-seasons'))rows.scrollTop=0
   else if(r.top<box.top+gap)rows.scrollTop+=r.top-box.top-gap
   else if(r.bottom>box.bottom-gap)rows.scrollTop+=r.bottom-box.bottom+gap
  }
 }
 function mark(button){
  if(!viewState||!main.contains(button))return
  const i=lines.findIndex(group=>group.includes(button))
  if(i<0)return
  menu.classList.remove('expanded')
  const group=lines[i],index=group.indexOf(button)
  position.line=i
  position.index=index
  position.selected.set(i,index)
  remember()
  align(button)
  if(viewState.home){
   const counter=button.closest('.sx-row')?.querySelector('.tv-counter')
   if(counter)counter.textContent=button.matches('.sx-all')?'':(index+1)+' / '+(group.length-Number(group.at(-1).matches('.sx-all')))
   viewState.spotlight(button)
  }
 }
 document.addEventListener('focusin',e=>mark(e.target))
 function move(button,horizontal,step){
  if(menu.contains(button)){
   if(horizontal){if(step>0)resume();return}
   const items=[...menu.querySelectorAll('button:not([hidden])')]
   focus(items[items.indexOf(button)+step])
   return
  }
  const i=position.line,here=lines[i]
  if(!here?.includes(button)){resume();return}
  if(horizontal){
   const next=here[position.index+step]
   if(next)focus(next)
   else if(step<0)openMenu()
   return
  }
  const dest=i+step,group=lines[dest]
  if(!group)return
  const max=group.length-1-Number(group.at(-1).matches('.sx-all'))
  const part=group.findIndex(el=>el.dataset.part&&el.getAttribute('aria-pressed')==='true')
  const index=position.selected.get(dest)??(part>=0?part:Math.min(max,position.index))
  focus(group[index]||group[0])
 }
 function previous(){
  const prior=stack.pop()
  if(!prior)return false
  restorePosition=prior.position
  prior.view.restore()
  return true
 }
 function up(page){
  const i=stack.map(entry=>entry.view.state.search?'':entry.view.state.page).lastIndexOf(page)
  if(i>=0){stack.length=i+1;return previous()}
  stack.length=0
  replace=true
  return false
 }
 function back(){
  const dialog=openDialog()
  if(dialog){
   if(dialog.id==='player'){
    const target=dialog.contains(document.activeElement)?document.activeElement:dialog
    target.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}))
   }else if(dialog.id==='house'&&$('#who-cancel,#who-back'))$('#who-cancel,#who-back').click()
   else if(dialog.dispatchEvent(new Event('cancel',{cancelable:true})))dialog.close()
   return true
  }
  if(main.hidden||!viewState)return false
  if(expanded()){
   if(viewState.home)return false
   menu.classList.remove('expanded')
   if(!previous()){replace=true;source('inicio').click()}
   return true
  }
  if(previous())return true
  openMenu()
  return true
 }
 // Los formularios y fichas tienen controles de distinto tamaño y conservan su orden visual.
 function spatial(scope,current,horizontal,step){
  const items=[...scope.querySelectorAll('button,input,a[href],select,textarea')].filter(el=>!el.disabled&&el.getClientRects().length&&getComputedStyle(el).visibility==='visible')
  if(!items.includes(current)){items[0]?.focus();return}
  const rect=current.getBoundingClientRect()
  let next,best=Infinity
  for(const item of items){
   if(item===current)continue
   const r=item.getBoundingClientRect()
   const dx=r.left+r.width/2-rect.left-rect.width/2,dy=r.top+r.height/2-rect.top-rect.height/2
   const forward=step*(horizontal?dx:dy)
   if(forward<5)continue
   const across=Math.abs(horizontal?dy:dx)
   const score=forward+across*2
   if(score<best){best=score;next=item}
  }
  next?.focus()
 }
 document.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey)return
  const button=document.activeElement,dialog=openDialog(),key=e.key
  const check=button.matches('input[type=radio],input[type=checkbox]')
  const editing=!check&&button.matches('input,textarea,[contenteditable]')
  if(['Escape','GoBack','BrowserBack'].includes(key)||key==='Backspace'&&!editing){
   if(dialog?.id==='player'&&key==='Escape')return
   e.preventDefault()
   if(!e.repeat)back()
   return
  }
  if(dialog?.id==='player'||dialog?.id==='house'&&!$('#who-form'))return
  if(['Enter','OK','Select','Accept'].includes(key)){
   if(button===query&&query.value.trim()&&!e.isComposing){
    e.preventDefault()
    if(!e.repeat)focus(rows.querySelector('.sx-folder,.sx-tile'))
    return
   }
   if(editing||button.matches('select'))return
   e.preventDefault()
   if(!e.repeat){
    if(check||button.matches('button,a[href]'))button.click()
    else if(!dialog)resume()
   }
   return
  }
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(key))return
  const horizontal=key==='ArrowLeft'||key==='ArrowRight',step=key==='ArrowLeft'||key==='ArrowUp'?-1:1
  if(editing&&horizontal&&!(button===query&&!button.value))return
  e.preventDefault()
  if(dialog||main.hidden)spatial(dialog||$('#access'),button,horizontal,step)
  else move(button,horizontal,step)
 },true)
 document.addEventListener('close',e=>{
  if(e.target.matches('dialog')&&!openDialog()&&!main.hidden)resume()
 },true)
 function visible(){
  root.classList.toggle('sx-browsing',!main.hidden)
  if(!main.hidden){syncMenu();restore()}
 }
 new MutationObserver(visible).observe(main,{attributes:true,attributeFilter:['hidden']})
 window.addEventListener('resize',()=>{if(viewState&&!main.hidden)restore()})
 visible()
 return {back,view,reset,up}
})()
