// Controles compartidos por el visor local y el acceso HTTPS de Sxmedia.
// La aplicación anfitriona decide cómo buscar en el archivo o convertirlo.
'use strict'
window.SxPlayer=(()=>{
 const shapes={
  back:'<path d="M20 12H4m7.5-7.5L4 12l7.5 7.5"/>',
  play:'<path d="M6 3.7a.9.9 0 0 1 1.4-.8l13.1 8.3a1 1 0 0 1 0 1.6L7.4 21.1a.9.9 0 0 1-1.4-.8Z" fill="currentColor" stroke="none"/>',
  pause:'<path d="M7.6 4.6v14.8M16.4 4.6v14.8" stroke-width="4.5" stroke-linecap="square"/>',
  next:'<path fill="currentColor" stroke="none" d="M4 4v16l12-8z"/><path d="M19 4.5v15" stroke-width="2.5"/>',
  replay:'<path d="M4 4v6h6M4 10a8.5 8.5 0 1 1 .5 6"/>',
  sound:'<path d="M3 9h4l5-4.5v15L7 15H3zM15.6 8.4a5 5 0 0 1 0 7.2M18.6 5.3a9.3 9.3 0 0 1 0 13.4"/>',
  muted:'<path d="M3 9h4l5-4.5v15L7 15H3zM16.5 9.5l5 5m0-5-5 5"/>',
  speed:'<path d="M5 18.7a9.5 9.5 0 1 1 14 0M12 12l4-5.2"/><circle cx="12" cy="12" r="2" fill="currentColor" stroke="none"/>',
  subtitles:'<path d="M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-6l-4 3v-3H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/><path d="M6.5 10H9m3 0h5.5m-11 4h6m3 0h2" stroke-width="1.5"/>',
  pip:'<rect x="2" y="4" width="20" height="16" rx="2"/><rect x="11" y="11" width="8" height="6" rx="1" fill="currentColor" stroke="none"/>',
  fullscreen:'<path d="M3.5 9V3.5H9m6 0h5.5V9m0 6v5.5H15m-6 0H3.5V15"/>',
  leave:'<path d="M3.5 9H9V3.5m6 0V9h5.5m0 6H15v5.5m-6 0V15H3.5"/>',
  compat:'<rect x="2" y="4" width="20" height="14" rx="2"/><path d="M9 21h6M10 8l5 3-5 3Z" stroke-width="1.5"/>'
 }
 for(const name of ['rewind','forward']){
  const flip=name==='forward'?'transform="translate(24 0) scale(-1 1)"':''
  shapes[name]='<path '+flip+' d="M9 1.8 5.6 5 9 8.2M5.6 5H13a8.4 8.4 0 1 1-8.1 10.8" stroke-width="1.65"/>'+
   '<path d="m7.9 12.1 1.8-1.4v5.6M16.3 13.5c0 3.9-3.9 3.9-3.9 0s3.9-3.9 3.9 0Z" stroke-width="1.35"/>'
 }
 const svg=name=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+shapes[name]+'</svg>'
 const clock=seconds=>{
  const n=Math.max(0,Math.floor(seconds))||0
  const pad=x=>String(x).padStart(2,'0')
  return (n>=3600?Math.floor(n/3600)+':':'')+pad(Math.floor(n/60)%60)+':'+pad(n%60)
 }
 const positive=n=>Number.isFinite(n)&&n>0?n:0
 const clamp=(n,min,max)=>Math.min(max,Math.max(min,n))
 const speedLabel=rate=>String(rate).replace('.',',')+'×'
 function create({player,video,onClose,onNext,onCompat,onSeek}){
  const get=selector=>player.querySelector(selector)
  const back=get('.top .back'),title=get('#now'),compat=get('#compat'),next=get('#next')
  const error=get('#playerror'),errorBack=get('#playerror .back')
  // Un <dialog> no admite requestFullscreen. La superficie interior mantiene
  // el video y sus controles juntos, sin cambiar el origen durante la película.
  const screen=document.createElement('div')
  screen.className='sx-screen'
  screen.tabIndex=-1
  screen.setAttribute('autofocus','')
  const ui=document.createElement('div')
  ui.className='sx-ui'
  function button(id,icon,label){
   return '<button type="button" data-sx="'+id+'" title="'+label+'" aria-label="'+label+'">'+svg(icon)+'</button>'
  }
  ui.innerHTML=`
   <div class="sx-gesture" aria-hidden="true"></div>
   <div class="sx-loading" role="status" aria-label="Cargando video" hidden></div>
   <div class="sx-feedback" role="status" aria-live="polite"></div>
   <div class="sx-controls">
    <div class="sx-timeline">
     <div class="sx-track"><i></i></div>
     <span class="sx-time-tip" aria-hidden="true" hidden></span>
     <input class="sx-position" type="range" aria-label="Posición de reproducción" min="0" max="1" step="0.1" value="0" disabled>
    </div>
    <div class="sx-player-row">
     <div class="sx-transport">
      ${button('play','play','Reproducir (K)')}
      ${button('rewind','rewind','Retroceder 10 segundos (J)')}
      ${button('forward','forward','Adelantar 10 segundos (L)')}
     </div>
     <div class="sx-audio">
      ${button('mute','sound','Silenciar (M)')}
      <input class="sx-volume" type="range" min="0" max="1" step="0.01" value="1" aria-label="Volumen">
     </div>
     <button type="button" class="sx-time" title="Cambiar entre duración y tiempo restante">
      <span class="sx-elapsed">00:00</span><span class="sx-duration"></span>
     </button>
     <div class="sx-tools">
      ${button('next','next','Siguiente episodio')}
      ${button('subtitles','subtitles','Subtítulos (C)')}
      ${button('speed','speed','Velocidad de reproducción')}
      ${button('pip','pip','Imagen en imagen')}
      ${button('full','fullscreen','Pantalla completa (F)')}
     </div>
    </div>
   </div>
   <div id="sx-rates" class="sx-rates" role="group" aria-label="Velocidad de reproducción" hidden>
    <strong>Velocidad de reproducción</strong>
    <div>${[.5,.75,1,1.25,1.5,2].map(r=>'<button type="button" data-rate="'+r+'">'+speedLabel(r)+'</button>').join('')}</div>
   </div>`
  const find=s=>ui.querySelector(s)
  const buttons=Object.fromEntries(Array.from(ui.querySelectorAll('[data-sx]'),b=>[b.dataset.sx,b]))
  const gesture=find('.sx-gesture'),position=find('.sx-position'),timeline=find('.sx-timeline')
  const time=find('.sx-time'),elapsed=find('.sx-elapsed'),total=find('.sx-duration')
  const volume=find('.sx-volume'),tip=find('.sx-time-tip'),rates=find('.sx-rates')
  const loading=find('.sx-loading'),feedback=find('.sx-feedback')
  const root=document,stop=new AbortController()
  const on=(target,event,handler)=>target.addEventListener(event,handler,{signal:stop.signal})
  const pipSupported=!!(root.pictureInPictureEnabled&&video.requestPictureInPicture&&!video.disablePictureInPicture)
  const fullscreen=()=>root.fullscreenElement||root.webkitFullscreenElement
  const enter=screen.requestFullscreen||screen.webkitRequestFullscreen
  const leave=root.exitFullscreen||root.webkitExitFullscreen
  let options={},preview=null,showRemaining=false,subtitles=true,rate=1
  let idleTimer,busyTimer,feedbackTimer,tapTimer,touchAt=0,previousTap=null,mouseTimer
  let lastVolume=1,dragging=false
  // Durante un salto hacia atrás el anfitrión puede anticipar la nueva
  // posición mediante un desfase negativo antes de cambiar la fuente.
  const offset=()=>options.compatible&&Number.isFinite(options.offset)?options.offset:0
  const duration=()=>options.compatible?positive(options.duration):positive(video.duration)||positive(options.duration)
  const now=()=>Math.max(0,offset()+positive(video.currentTime))
  const canSeek=()=>!!duration()||!!(options.compatible&&onSeek)
  function decorate(b,icon,label){
   if(b.dataset.sxIcon!==icon){b.innerHTML=svg(icon);b.dataset.sxIcon=icon}
   b.title=label
   b.setAttribute('aria-label',label)
  }
  function report(text,side=''){
   clearTimeout(feedbackTimer)
   feedback.dataset.side=side
   feedback.textContent=text
   feedbackTimer=setTimeout(()=>feedback.textContent='',850)
  }
  function busy(active){
   clearTimeout(busyTimer)
   if(!active){loading.hidden=true;return}
   busyTimer=setTimeout(()=>{if(player.open&&error.hidden)loading.hidden=false},400)
  }
  function hide(){
   if(!rates.hidden||dragging||!error.hidden||video.ended)return
   screen.classList.add('sx-sleep')
  }
  function show(){
   clearTimeout(idleTimer)
   screen.classList.remove('sx-sleep')
   if(!video.paused&&!video.ended&&rates.hidden&&!dragging){
    idleTimer=setTimeout(()=>{
     if(!screen.querySelector('button:focus-visible,input:focus-visible'))hide()
    },3000)
   }
  }
  function setRates(open,focus=false){
   rates.hidden=!open
   buttons.speed.setAttribute('aria-expanded',String(open))
   if(focus)(open?rates.querySelector('[aria-pressed=true]'):buttons.speed)?.focus()
   show()
  }
  function syncRate(){
   for(const b of rates.querySelectorAll('button'))b.setAttribute('aria-pressed',String(+b.dataset.rate===rate))
   buttons.speed.title='Velocidad de reproducción · '+speedLabel(rate)
   buttons.speed.setAttribute('aria-label',buttons.speed.title)
   buttons.speed.dataset.speed=rate===1?'':speedLabel(rate)
  }
  function syncAudio(){
   const muted=video.muted||!video.volume
   if(video.volume>0)lastVolume=video.volume
   volume.value=muted?0:video.volume
   volume.style.setProperty('--sx-volume',Number(volume.value)*100+'%')
   volume.setAttribute('aria-valuetext',Math.round(+volume.value*100)+' %')
   decorate(buttons.mute,muted?'muted':'sound',muted?'Activar sonido (M)':'Silenciar (M)')
  }
  function mute(){
   if(video.muted||!video.volume){
    if(!video.volume)video.volume=lastVolume
    video.muted=false
   }else video.muted=true
  }
  function setVolume(value){
   video.volume=clamp(value,0,1)
   video.muted=value<=0
   syncAudio()
  }
  function setSubtitles(){
   buttons.subtitles.hidden=!options.hasSub
   buttons.subtitles.setAttribute('aria-pressed',String(subtitles))
   for(const t of Array.from(video.textTracks||[])){
    if(t.kind==='subtitles'||t.kind==='captions'){
     t.mode=subtitles?'showing':'disabled'
     break
    }
   }
  }
  function toggleSubtitles(){
   if(!options.hasSub)return
   subtitles=!subtitles;setSubtitles()
   report(subtitles?'Subtítulos activados':'Subtítulos desactivados')
  }
  function syncPlay(){
   const paused=video.paused
   decorate(buttons.play,video.ended?'replay':paused?'play':'pause',video.ended?'Volver a ver':paused?'Reproducir (K)':'Pausar (K)')
  }
  function togglePlay(){
   if(!error.hidden)return
   if(video.ended&&options.compatible&&offset()){seek(0);return}
   if(video.paused)video.play().catch(e=>{if(e.name!=='AbortError')show()})
   else video.pause()
  }
  function renderTime(){
   const length=duration(),at=clamp(preview??now(),0,length||Infinity)
   const ready=canSeek()
   position.disabled=!length
   buttons.rewind.disabled=buttons.forward.disabled=!ready
   timeline.classList.toggle('sx-unknown',!length)
   if(length){
    if(+position.max!==length)position.max=length
    if(preview===null)position.value=at
    position.setAttribute('aria-valuetext',clock(at)+' de '+clock(length))
   }
   const percent=n=>length?clamp(n/length*100,0,100)+'%':'0%'
   timeline.style.setProperty('--sx-played',percent(at))
   let ahead=0
   const buffer=video.buffered
   for(let i=0;i<buffer.length;i++){
    if(buffer.start(i)<=video.currentTime+.25&&buffer.end(i)>=video.currentTime){
     ahead=buffer.end(i)+offset();break
    }
   }
   timeline.style.setProperty('--sx-buffered',percent(ahead))
   elapsed.textContent=clock(at)
   total.textContent=length?' / '+(showRemaining?'−'+clock(length-at):clock(length)):''
   time.setAttribute('aria-label',clock(at)+(length?' de '+clock(length)+'. Quedan '+clock(length-at):''))
  }
  function seek(seconds){
   if(!canSeek()||!Number.isFinite(seconds))return
   const target=clamp(seconds,0,duration()||Infinity)
   if(onSeek)onSeek(target)
   else video.currentTime=target
   renderTime();show()
  }
  function skip(delta){
   if(!canSeek())return
   seek(now()+delta)
   report((delta>0?'+':'−')+Math.abs(delta)+' s',delta>0?'right':'left')
  }
  function tooltip(t){
   if(!duration())return
   tip.hidden=false
   tip.style.setProperty('--sx-pointer',clamp(t/duration()*100,0,100)+'%')
   tip.textContent=clock(t)
  }
  function finishDrag(confirm){
   const target=preview
   dragging=false;preview=null;tip.hidden=true
   if(confirm&&target!==null)seek(target)
   else renderTime()
   show()
  }
  on(position,'pointerdown',()=>{dragging=true;show()})
  on(position,'pointermove',e=>{
   const box=position.getBoundingClientRect()
   tooltip(preview??duration()*clamp((e.clientX-box.left)/box.width,0,1))
  })
  on(position,'pointerleave',()=>{if(!dragging)tip.hidden=true})
  on(position,'input',()=>{preview=+position.value;tooltip(preview);renderTime()})
  // El arrastre nunca inicia una conversión. Solo se confirma el destino final.
  on(position,'change',()=>{if(!dragging&&preview!==null)finishDrag(true)})
  on(root,'pointerup',()=>{if(dragging)finishDrag(true)})
  on(position,'pointercancel',()=>finishDrag(false))
  on(position,'blur',()=>{if(dragging||preview!==null)finishDrag(false)})
  on(volume,'input',()=>setVolume(+volume.value))
  on(time,'click',()=>{showRemaining=!showRemaining;renderTime()})
  function syncScreen(){
   const full=fullscreen()===screen||video.webkitDisplayingFullscreen
   decorate(buttons.full,full?'leave':'fullscreen',full?'Salir de pantalla completa (F)':'Pantalla completa (F)')
   buttons.pip.setAttribute('aria-pressed',String(root.pictureInPictureElement===video))
   if(player.open)show()
  }
  async function toggleFull(){
   try{
    if(fullscreen()===screen)return await leave.call(root)
    if(enter){await enter.call(screen);return}
    if(video.webkitEnterFullscreen){video.webkitEnterFullscreen();return}
   }catch{
    if(video.webkitEnterFullscreen&&!video.webkitDisplayingFullscreen){
     try{video.webkitEnterFullscreen();return}catch{}
    }
   }
   report('Pantalla completa no disponible')
  }
  async function togglePip(){
   try{
    if(root.pictureInPictureElement===video)await root.exitPictureInPicture()
    else await video.requestPictureInPicture()
   }catch{report('Imagen en imagen no disponible')}
  }
  const close=()=>onClose?onClose():player.close()
  const nextEpisode=()=>{if(options.hasNext)onNext?.()}
  const actions={
   play:togglePlay,rewind:()=>skip(-10),forward:()=>skip(10),mute,
   next:nextEpisode,subtitles:toggleSubtitles,
   speed:e=>setRates(rates.hidden,e.detail===0),pip:togglePip,full:toggleFull
  }
  for(const [name,action] of Object.entries(actions))on(buttons[name],'click',action)
  on(next,'click',nextEpisode)
  on(back,'click',close)
  on(errorBack,'click',close)
  on(compat,'click',()=>onCompat?.())
  on(rates,'click',e=>{
   const b=e.target.closest('[data-rate]')
   if(!b)return
   rate=+b.dataset.rate
   video.defaultPlaybackRate=video.playbackRate=rate
   syncRate();setRates(false,e.detail===0)
  })
  on(screen,'pointerdown',e=>{
   if(!rates.hidden&&!rates.contains(e.target)&&!buttons.speed.contains(e.target))setRates(false)
   if(!gesture.contains(e.target)||e.pointerType==='mouse')show()
  })
  on(screen,'pointermove',e=>{if(e.pointerType==='mouse')show()})
  on(screen,'focusin',e=>{if(e.target!==screen)show()})
  on(screen,'focusout',()=>{if(player.open)show()})
  on(gesture,'pointerup',e=>{
   if(e.pointerType==='mouse'||!e.isPrimary)return
   touchAt=Date.now()
   clearTimeout(tapTimer)
   const box=gesture.getBoundingClientRect()
   const x=(e.clientX-box.left)/box.width
   const zone=x<.36?-1:x>.64?1:0
   if(previousTap&&previousTap.zone===zone&&touchAt-previousTap.at<300){
    previousTap=null
    if(zone)skip(zone*10)
    else togglePlay()
   }else{
    previousTap={zone,at:touchAt}
    tapTimer=setTimeout(()=>{
     previousTap=null
     if(screen.classList.contains('sx-sleep'))show()
     else hide()
    },300)
   }
  })
  on(gesture,'click',()=>{
   if(Date.now()-touchAt<650)return
   clearTimeout(mouseTimer)
   mouseTimer=setTimeout(togglePlay,230)
  })
  on(gesture,'dblclick',()=>{
   if(Date.now()-touchAt<650)return
   clearTimeout(mouseTimer);toggleFull()
  })
  on(player,'cancel',e=>{
   if(!rates.hidden){e.preventDefault();setRates(false,true)}
   else if(fullscreen()===screen){e.preventDefault();toggleFull()}
  })
  on(root,'keydown',e=>{
   if(!player.open||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey)return
   const key=e.key.toLowerCase()
   if(key==='escape'&&!rates.hidden){e.preventDefault();setRates(false,true);return}
   if(!error.hidden||!rates.hidden)return
   if(e.target===volume&&['arrowup','arrowdown','arrowleft','arrowright','home','end'].includes(key))return
   if(key===' '&&e.target.closest?.('button:focus-visible'))return
   const shortcuts={
    ' ':togglePlay,k:togglePlay,m:mute,f:toggleFull,c:toggleSubtitles,
    arrowleft:()=>skip(-10),j:()=>skip(-10),arrowright:()=>skip(10),l:()=>skip(10),
    arrowup:()=>setVolume(video.volume+.05),arrowdown:()=>setVolume(video.volume-.05),
    home:()=>seek(0),end:()=>{if(duration())seek(duration())}
   }
   const action=shortcuts[key]
   if(!action)return
   e.preventDefault()
   if(e.repeat&&!key.startsWith('arrow')&&!['j','l'].includes(key))return
   action();show()
  })
  for(const event of ['fullscreenchange','webkitfullscreenchange'])on(root,event,syncScreen)
  for(const event of ['enterpictureinpicture','leavepictureinpicture','webkitbeginfullscreen','webkitendfullscreen'])on(video,event,syncScreen)
  for(const event of ['durationchange','timeupdate','progress'])on(video,event,renderTime)
  for(const event of ['play','pause','ended'])on(video,event,()=>{syncPlay();show()})
  for(const event of ['waiting','seeking','loadstart'])on(video,event,()=>busy(true))
  for(const event of ['playing','canplay','ended','error','emptied'])on(video,event,()=>{
   busy(false)
   if(event==='error')show()
  })
  on(video,'loadedmetadata',()=>{video.playbackRate=rate;setSubtitles();renderTime()})
  on(video,'volumechange',syncAudio)
  function sync(changes={}){
   Object.assign(options,changes)
   syncPlay();syncAudio();syncRate();renderTime()
  }
  function clear(){
   for(const timer of [idleTimer,busyTimer,feedbackTimer,tapTimer,mouseTimer])clearTimeout(timer)
   dragging=false;preview=null;previousTap=null
   rates.hidden=tip.hidden=loading.hidden=true
   buttons.speed.setAttribute('aria-expanded','false')
   feedback.textContent=''
  }
  function reset(config){
   clear()
   options={...config}
   title.textContent=options.title||''
   compat.hidden=!options.canCompat
   compat.setAttribute('aria-pressed',String(!!options.compatible))
   compat.title=options.compatible?'Volver al original':'Modo compatible'
   compat.setAttribute('aria-label',compat.title)
   compat.innerHTML=svg('compat')+'<span>'+compat.title+'</span>'
   buttons.next.hidden=!options.hasNext
   buttons.pip.hidden=!pipSupported
   buttons.full.hidden=!enter&&!video.webkitEnterFullscreen
   setSubtitles();sync();syncScreen();show()
  }
  function closed(){
   if(fullscreen()===screen&&leave)Promise.resolve(leave.call(root)).catch(()=>{})
   if(root.pictureInPictureElement===video)root.exitPictureInPicture().catch(()=>{})
   clear()
  }
  on(player,'close',closed)
  function destroy(){
   stop.abort();closed()
   video.controls=true
   ui.remove()
   screen.replaceWith(...screen.childNodes)
   player.classList.remove('sx-player')
  }
  buttons.speed.setAttribute('aria-controls',rates.id)
  decorate(back,'back','Volver al catálogo')
  player.setAttribute('aria-labelledby','now')
  screen.append(...player.childNodes,ui)
  player.append(screen)
  player.classList.add('sx-player')
  video.controls=false
  return {reset,sync,show,hide,destroy}
 }
 return {create}
})()
