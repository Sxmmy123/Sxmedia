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
  brightness:'<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4M17.6 17.6 19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>',
  speed:'<path d="M5 18.7a9.5 9.5 0 1 1 14 0M12 12l4-5.2"/><circle cx="12" cy="12" r="2" fill="currentColor" stroke="none"/>',
  subtitles:'<path d="M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-6l-4 3v-3H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/><path d="M6.5 10H9m3 0h5.5m-11 4h6m3 0h2" stroke-width="1.5"/>',
  quality:'<path d="M3 6h10m5 0h3M3 12h3m5 0h10M3 18h10m5 0h3"/><circle cx="15.5" cy="6" r="2.2"/><circle cx="8.5" cy="12" r="2.2"/><circle cx="15.5" cy="18" r="2.2"/>',
  cast:'<path d="M2.5 8V5.5a1.5 1.5 0 0 1 1.5-1.5h16a1.5 1.5 0 0 1 1.5 1.5v13a1.5 1.5 0 0 1-1.5 1.5h-5M2.5 11a9 9 0 0 1 9 9m-9-5a5 5 0 0 1 5 5"/><circle cx="3" cy="19.5" r="1" fill="currentColor" stroke="none"/>',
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
 function create({player,video,onClose,onNext,onCompat,onSeek,onSelect,onSend,tv}){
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
   <div class="sx-level" aria-hidden="true" hidden>
    <span class="sx-level-icon"></span>
    <span class="sx-level-label"></span>
    <span class="sx-level-value"></span>
    <span class="sx-level-track"></span>
   </div>
   <div class="sx-level-notice" role="status" aria-live="polite"></div>
   <div class="sx-controls">
    <div class="sx-timeline">
     <div class="sx-track" aria-hidden="true"><span class="sx-buffered"></span><i></i></div>
     <span class="sx-time-tip" aria-hidden="true" hidden>
      <span class="sx-seek-image"></span>
      <span class="sx-tip-label"><span class="sx-tip-time"></span><span class="sx-tip-ready" hidden>Listo</span></span>
     </span>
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
      ${button('subtitles','subtitles','Audio y subtítulos (C)')}
      ${button('quality','quality','Calidad de video')}
      ${button('speed','speed','Velocidad de reproducción')}
      ${button('pip','pip','Imagen en imagen')}
      ${button('full','fullscreen','Pantalla completa (F)')}
     </div>
    </div>
   </div>
   ${button('cast','cast','Ver en TV')}
   <button type="button" class="sx-skip" hidden>${svg('next')}Saltar introducción</button>
   <div class="sx-countdown" role="group" aria-label="Reproducción automática" hidden>
    <div role="status"><small>Siguiente episodio</small><strong></strong></div>
    <div><button type="button" class="sx-cancel">Cancelar</button><button type="button" class="sx-continue" aria-label="Reproducir siguiente episodio ahora">${svg('play')}<span></span></button></div>
   </div>
   <div id="sx-tracks" class="sx-panel sx-tracks" role="group" aria-label="Audio y subtítulos" hidden></div>
   <div id="sx-quality" class="sx-panel" role="group" aria-label="Calidad de video" hidden></div>
   <div id="sx-cast" class="sx-panel" role="group" aria-label="Ver en TV" hidden>
    <strong class="sx-cast-title">Ver en TV</strong>
    <form class="sx-send" hidden novalidate>
     <p>En la TV, abre Sxmedia con el mismo perfil y elige <b>Mi cuenta → Recibir en TV</b>.</p>
     <label for="sx-tv-code">Código de la TV</label>
     <div>
      <input id="sx-tv-code" type="text" inputmode="numeric" enterkeyhint="send" autocomplete="off" placeholder="000000" pattern="[0-9]{6}" minlength="6" maxlength="6" required aria-describedby="sx-tv-hint">
      <button type="submit" class="sx-submit">Enviar y controlar</button>
     </div>
     <small id="sx-tv-hint">Seis dígitos, un solo uso. Válido por 5 minutos.</small>
    </form>
    <div class="sx-remote" role="group" aria-label="Control de TV" hidden>
     <div class="sx-remote-head">${svg('cast')}<span>Control de TV</span><span class="sx-remote-state" role="status"></span></div>
     <strong class="sx-remote-title"></strong>
     <fieldset class="sx-remote-player" aria-label="Reproducción en la TV" hidden>
      <input type="range" class="sx-remote-position" aria-label="Posición del video en la TV" min="0" max="1" step="1" value="0">
      <div class="sx-remote-clock"><span class="sx-remote-time"></span><span class="sx-remote-length"></span></div>
      <div class="sx-remote-transport">
       <button type="button" data-tv="rewind" aria-label="Retroceder 10 segundos en TV">${svg('rewind')}</button>
       <button type="button" data-tv="play" aria-label="Reproducir en TV">${svg('play')}</button>
       <button type="button" data-tv="forward" aria-label="Adelantar 10 segundos en TV">${svg('forward')}</button>
      </div>
      <div class="sx-remote-sound">
       <button type="button" data-tv="mute" aria-label="Silenciar la TV">${svg('sound')}</button>
       <input type="range" class="sx-remote-volume" aria-label="Volumen del reproductor de TV" min="0" max="1" step=".01" value="1">
       <span class="sx-remote-percent"></span>
      </div>
      <div class="sx-remote-options">
       <label class="sx-tv-audio" hidden>Audio<select data-tv="audio"></select></label>
       <label class="sx-tv-subtitle" hidden>Subtítulos<select data-tv="subtitle"></select></label>
       <label class="sx-tv-quality" hidden>Calidad<select data-tv="quality"></select></label>
      </div>
      <button type="button" data-tv="next" hidden>${svg('next')}Siguiente episodio</button>
     </fieldset>
     <button type="button" data-tv="send" hidden>${svg('cast')}Enviar este video</button>
     <div class="sx-remote-actions">
      <button type="button" data-tv="stop" hidden>Detener en TV</button>
      <button type="button" data-tv="disconnect">Desconectar</button>
     </div>
     <p class="sx-remote-error" role="alert"></p>
    </div>
    <p class="sx-send-status" role="status" aria-live="polite"></p>
    <button type="button" class="sx-receiver" hidden>Elegir dispositivo</button>
    <details class="sx-mirror">
     <summary>Duplicar la pantalla</summary>
     <p></p><small></small>
    </details>
    <button type="button" class="sx-done">Entendido</button>
   </div>
   <div id="sx-rates" class="sx-panel sx-rates" role="group" aria-label="Velocidad de reproducción" hidden>
    <strong>Velocidad de reproducción</strong>
    <div>${[.5,.75,1,1.25,1.5,2].map(r=>'<button type="button" data-rate="'+r+'">'+speedLabel(r)+'</button>').join('')}</div>
   </div>`
  const find=s=>ui.querySelector(s)
  const buttons=Object.fromEntries(Array.from(ui.querySelectorAll('[data-sx]'),b=>[b.dataset.sx,b]))
  const gesture=find('.sx-gesture'),position=find('.sx-position'),timeline=find('.sx-timeline')
  const time=find('.sx-time'),elapsed=find('.sx-elapsed'),total=find('.sx-duration')
  const volume=find('.sx-volume'),tip=find('.sx-time-tip'),rates=find('.sx-rates')
  const thumb=find('.sx-seek-image'),tipTime=find('.sx-tip-time'),skipIntro=find('.sx-skip')
  const loaded=find('.sx-buffered'),tipReady=find('.sx-tip-ready')
  const countdown=find('.sx-countdown'),cancelNext=find('.sx-cancel'),runNext=find('.sx-continue')
  const panels={speed:rates,subtitles:find('#sx-tracks'),quality:find('#sx-quality'),cast:find('#sx-cast')}
  const receiver=find('.sx-receiver'),done=find('.sx-done')
  const sendForm=find('.sx-send'),tvCode=find('#sx-tv-code'),submit=find('.sx-submit')
  const sendStatus=find('.sx-send-status'),mirror=find('.sx-mirror')
  const remote=find('.sx-remote'),castTitle=find('.sx-cast-title'),remoteTitle=find('.sx-remote-title')
  const remotePlayer=find('.sx-remote-player'),remoteState=find('.sx-remote-state'),remoteError=find('.sx-remote-error')
  const tvTime=find('.sx-remote-time'),tvLength=find('.sx-remote-length'),tvPercent=find('.sx-remote-percent')
  const tvPosition=find('.sx-remote-position'),tvVolume=find('.sx-remote-volume')
  const keys=['play','rewind','forward','mute','next','audio','subtitle','quality','send','stop','disconnect']
  const pad=Object.fromEntries(keys.map(key=>[key,find('[data-tv="'+key+'"]')]))
  const loading=find('.sx-loading'),feedback=find('.sx-feedback')
  const level=find('.sx-level'),levelIcon=find('.sx-level-icon'),levelNotice=find('.sx-level-notice')
  const levelLabel=find('.sx-level-label'),levelValue=find('.sx-level-value')
  const root=document,stop=new AbortController()
  const lounge=()=>root.documentElement?.classList.contains('sx-lounge')
  const on=(target,event,handler)=>target.addEventListener(event,handler,{signal:stop.signal})
  const pipSupported=!!(root.pictureInPictureEnabled&&video.requestPictureInPicture&&!video.disablePictureInPicture)
  const fullscreen=()=>root.fullscreenElement||root.webkitFullscreenElement
  const enter=screen.requestFullscreen||screen.webkitRequestFullscreen
  const leave=root.exitFullscreen||root.webkitExitFullscreen
  let options={},preview=null,showRemaining=false,subtitles=true,rate=1
  let idleTimer,busyTimer,feedbackTimer,tapTimer,touchAt=0,previousTap=null,mouseTimer
  let lastVolume=1,dragging=false
  let adjustment=null,levelTimer,brightness=1,originalFilter=null
  let panel='',nextTimer,remaining=0,previousSubtitle='off'
  let thumbTimer,inFlight,wanted=null,failures=0
  const frames=new Map()
  let tipAt=null,dragPointer=null,lastSeek=null
  const ranges=[]
  // El desfase pertenece a la fuente cargada. Una posición pendiente mueve
  // el reloj y el cursor, pero nunca desplaza los tramos ya disponibles.
  const offset=()=>Number.isFinite(options.offset)?options.offset:0
  const duration=()=>options.compatible?positive(options.duration):positive(video.duration)||positive(options.duration)
  const now=()=>Number.isFinite(options.pending)?Math.max(0,options.pending):Math.max(0,offset()+positive(video.currentTime))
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
   if(panel||dragging||!error.hidden||video.ended)return
   closeTip()
   screen.classList.add('sx-sleep')
  }
  function show(){
   clearTimeout(idleTimer)
   screen.classList.remove('sx-sleep')
   if(!video.paused&&!video.ended&&!panel&&!dragging){
    idleTimer=setTimeout(()=>{
     if(lounge()&&!panel&&screen.contains(root.activeElement)&&root.activeElement!==screen)
      screen.focus({preventScroll:true})
     if(!screen.querySelector('button:focus-visible,input:focus-visible'))hide()
    },3000)
   }
  }
  function setPanel(name='',focus=false){
   const previous=panel
   if(previous==='cast'&&name!=='cast'){
    stopRemote()
    if(!submit.disabled)resetSend()
    if(options.remoteOnly){close();return}
   }
   panel=name
   for(const [id,box] of Object.entries(panels)){
    box.hidden=id!==panel
    buttons[id].setAttribute('aria-expanded',String(id===panel))
   }
   if(panel){
    closeTip()
    if(!countdown.hidden)stopNext(true)
    if(panel==='cast')setupTv()
    if(focus&&panel==='cast')(!sendForm.hidden&&!submit.disabled?tvCode:!receiver.hidden?receiver:!remotePlayer.hidden?pad.play:done).focus()
    else if(focus)(panels[panel].querySelector('[aria-pressed=true]')||panels[panel].querySelector('button:not([hidden]):not(:disabled)'))?.focus()
   }else if(focus)buttons[previous]?.focus()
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
   const target=clamp(value,0,1)
   // En algunos móviles el volumen lo controla exclusivamente el sistema.
   try{video.volume=target}catch{}
   if(target>0&&Math.abs(video.volume-target)>.01){syncAudio();return false}
   video.muted=target===0
   syncAudio()
   return true
  }
  function endLevel(){
   if(level.hidden)return
   levelNotice.textContent=levelLabel.textContent+' '+levelValue.textContent
   clearTimeout(levelTimer)
   levelTimer=setTimeout(()=>level.hidden=true,850)
  }
  function adjust(kind,value,keyboard=false){
   const light=kind==='brightness'
   value=Math.round(clamp(value,light ? .25 : 0,light ? 1.5 : 1)*100)/100
   if(light){
    if(originalFilter===null)originalFilter=video.style.filter||''
    brightness=value
    video.style.filter=brightness===1?originalFilter:'brightness('+Math.round(value*100)+'%)'
   }else if(!setVolume(value)){
    level.hidden=true
    report('Usa los botones de volumen de tu dispositivo')
    return
   }
   clearTimeout(levelTimer)
   feedback.textContent=''
   const icon=light?'brightness':value?'sound':'muted'
   if(levelIcon.dataset.icon!==icon){
    levelIcon.dataset.icon=icon
    levelIcon.innerHTML=svg(icon)
   }
   level.dataset.kind=kind
   levelLabel.textContent=light?'Brillo':'Volumen'
   levelValue.textContent=Math.round(value*100)+' %'
   level.style.setProperty('--sx-level',value/(light?1.5:1)*100+'%')
   level.hidden=false
   if(keyboard)endLevel()
  }
  function resetLevel(restore=false){
   clearTimeout(levelTimer)
   level.hidden=true
   levelNotice.textContent=''
   adjustment=null
   if(restore&&originalFilter!==null){
    video.style.filter=originalFilter
    originalFilter=null
    brightness=1
   }
  }
  // El lado se decide al empezar y nunca cambia al cruzar la mitad.
  // Solo la capa del video captura el puntero, sin interferir con los botones.
  on(gesture,'pointerdown',e=>{
   if(fullscreen()!==screen||panel||dragging||!error.hidden||!player.open||e.button!==0||!e.isPrimary)return
   const box=gesture.getBoundingClientRect()
   const left=e.clientX-box.left<box.width/2
   adjustment={id:e.pointerId,x:e.clientX,y:e.clientY,span:Math.max(120,box.height*.65),
    kind:left?'brightness':'volume',start:left?brightness:video.muted?0:video.volume}
   try{gesture.setPointerCapture(e.pointerId)}catch{}
  })
  on(gesture,'pointermove',e=>{
   const a=adjustment
   if(!a||a.id!==e.pointerId||fullscreen()!==screen)return
   const dx=Math.abs(e.clientX-a.x),dy=a.y-e.clientY
   if(!a.axis){
    if(Math.max(dx,Math.abs(dy))<10)return
    a.axis=Math.abs(dy)>dx?'vertical':'horizontal'
    clearTimeout(mouseTimer);clearTimeout(tapTimer);previousTap=null
   }
   if(a.axis==='vertical')adjust(a.kind,a.start+dy/a.span)
  })
  function finishAdjustment(e){
   if(!adjustment||adjustment.id!==e.pointerId)return false
   const {axis}=adjustment
   adjustment=null
   if(!axis)return false
   touchAt=Date.now()
   if(axis==='vertical')endLevel()
   return true
  }
  on(gesture,'pointercancel',finishAdjustment)
  on(gesture,'lostpointercapture',finishAdjustment)
  function setSubtitles(){
   if(options.media)return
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
   if(options.media){
    const {subtitles:list,subtitleIndex}=options.media
    const enabled=list.filter(t=>!t.disabled)
    if(!enabled.length){report('No hay subtítulos disponibles');return}
    const value=subtitleIndex==='off'?(enabled.find(t=>t.id===previousSubtitle)||enabled[0]).id:'off'
    onSelect?.('subtitle',value)
    report(value==='off'?'Subtítulos desactivados':'Subtítulos activados')
    return
   }
   if(!options.hasSub)return
   subtitles=!subtitles;setSubtitles()
   report(subtitles?'Subtítulos activados':'Subtítulos desactivados')
  }
  function heading(parent,label){
   const title=document.createElement('strong')
   title.textContent=label
   parent.append(title)
  }
  function choice(parent,type,id,label,active,disabled=false){
   const b=document.createElement('button')
   b.type='button'
   b.dataset.choice=type
   b.dataset.value=id
   b.textContent=label
   b.disabled=disabled
   b.setAttribute('aria-pressed',String(id===active))
   parent.append(b)
  }
  function syncMedia(){
   compat.hidden=!options.canCompat
   compat.setAttribute('aria-pressed',String(!!options.compatible))
   compat.title=options.compatible?'Volver al original':'Modo compatible'
   compat.setAttribute('aria-label',compat.title)
   compat.innerHTML=svg('compat')+'<span>'+compat.title+'</span>'
   buttons.quality.hidden=!options.canCompat||!options.media
   if(!options.media){setSubtitles();return}
   const {audio,subtitles,qualities,quality,resolution,audioIndex,subtitleIndex,pending}=options.media
   if(subtitleIndex!=='off')previousSubtitle=subtitleIndex
   const menu=panels.subtitles,qualityMenu=panels.quality
   buttons.subtitles.hidden=!audio.length&&!subtitles.length
   buttons.subtitles.setAttribute('aria-pressed',String(subtitleIndex!=='off'))
   menu.replaceChildren()
   if(audio.length){
    const column=document.createElement('div')
    heading(column,'Audio')
    for(const track of audio){
     choice(column,'audio',track.id,track.label||'Pista '+(+track.id+1),audioIndex)
    }
    menu.append(column)
   }
   if(subtitles.length){
    const column=document.createElement('div')
    heading(column,'Subtítulos')
    choice(column,'subtitle','off','Desactivados',subtitleIndex)
    for(const track of subtitles){
     const label=(track.label||'Pista '+(+track.id+1))+(track.disabled?' · No compatible':'')
     choice(column,'subtitle',track.id,label,subtitleIndex,track.disabled)
    }
    menu.append(column)
   }
   qualityMenu.replaceChildren()
   heading(qualityMenu,'Calidad de video')
   const actual=resolution?resolution+'p':options.compatible?'Modo compatible':'Original'
   choice(qualityMenu,'quality','auto',quality==='auto'?'Automática · '+actual:'Automática',quality)
   choice(qualityMenu,'quality','original','Original',quality)
   if(pending)heading(qualityMenu,'Comprobando resoluciones…')
   else for(const h of [...qualities].reverse())choice(qualityMenu,'quality',String(h),h+'p',quality)
   const caption=document.createElement('small')
   caption.textContent=quality==='auto'?'La calidad se ajusta según tu conexión.':'Usa Automática para adaptar la calidad a tu conexión.'
   qualityMenu.append(caption)
   buttons.quality.title='Calidad de video · '+(quality==='auto'?'Automática':actual)
   buttons.quality.setAttribute('aria-label',buttons.quality.title)
  }
  // Solo los cortos públicos de esta página se pueden entregar a un receptor.
  // La duplicación de pantalla mantiene los medios privados en el navegador.
  function publicClip(){
   if(options.privateMedia||video.disableRemotePlayback)return false
   try{
    return ['Orbita','Bosque','Marea','Eclipse'].some(id=>video.src===new URL('./cortos/'+id+'.mp4',location.href).href)
   }catch{return false}
  }
  // El mando representa exclusivamente el estado anunciado por el receptor.
  // Nunca usamos el reloj ni el volumen del video local para mover sus barras.
  let remoteView=null,reading=false,pollTimer,clockTimer
  const lists=new WeakMap()
  const linked=()=>!!tv?.linked()
  const tvActive=view=>view&&view===remoteView&&panel==='cast'&&player.open
  function castButton(){
   const connected=linked()
   buttons.cast.classList.toggle('sx-connected',connected)
   buttons.cast.title=connected?'Control de TV':'Ver en TV'
   buttons.cast.setAttribute('aria-label',buttons.cast.title)
  }
  function stopRemote(){
   clearTimeout(pollTimer)
   clearTimeout(clockTimer)
   remoteView=null
   remote.hidden=remotePlayer.hidden=true
   pad.disconnect.disabled=false
  }
  function bar(input,value,max,label){
   input.style.setProperty('--sx-fill',clamp(value/max*100,0,100)+'%')
   input.setAttribute('aria-valuetext',label)
  }
  function progress(view){
   const state=view.state
   const dt=state.playing&&!state.paused?(Date.now()-view.time)/1000:0
   return clamp(positive(state.at)+clamp(dt,0,4),0,positive(state.duration)||604799)
  }
  function paintClock(view){
   clearTimeout(clockTimer)
   if(!tvActive(view)||!view.state||document.hidden)return
   const length=positive(view.state.duration)
   const at=view.seeking?+tvPosition.value:progress(view)
   if(!view.seeking){
    tvPosition.max=Math.max(1,Math.floor(length))
    tvPosition.disabled=!length
    tvPosition.value=Math.floor(at)
   }
   tvTime.textContent=clock(at)
   tvLength.textContent=length?clock(length):''
   bar(tvPosition,at,length||604799,clock(at)+(length?' de '+clock(length):''))
   if(view.state.playing&&!view.state.paused&&!view.seeking&&Date.now()-view.time<4000)
    clockTimer=setTimeout(()=>paintClock(view),1000)
  }
  function paintVolume(value){
   tvPercent.textContent=Math.round(value*100)+' %'
   bar(tvVolume,value,1,tvPercent.textContent)
  }
  function selectTracks(key,list,selected){
   const select=pad[key]
   find('.sx-tv-'+key).hidden=!list.length
   if(!list.length)return
   const signature=JSON.stringify(list)
   if(lists.get(select)!==signature){
    lists.set(select,signature)
    select.replaceChildren()
    for(const {id,label,disabled} of list){
     const opt=document.createElement('option')
     opt.value=id
     opt.textContent=label
     opt.disabled=!!disabled
     select.append(opt)
    }
   }
   if(select.value!==selected)select.value=selected
  }
  function paintRemote(view){
   const s=view.state,ready=view.connected&&!!s
   const status=!view.connected?'Esperando la TV':!s?'Conectada':s.paused?'En pausa':s.playing?'Reproduciendo':'Cargando…'
   if(remoteState.textContent!==status)remoteState.textContent=status
   remote.dataset.connected=String(view.connected)
   remoteTitle.textContent=s?.title||(view.connected?'Sin reproducción':'Conectando con tu TV…')
   remotePlayer.hidden=pad.stop.hidden=!s
   remotePlayer.disabled=pad.stop.disabled=!ready
   pad.send.hidden=!view.received||!onSend||!options.canSend||!options.videoId||options.videoId===s?.id
   pad.send.disabled=submit.disabled
   if(!s)return
   decorate(pad.play,s.paused?'play':'pause',s.paused?'Reanudar en TV':'Pausar en TV')
   decorate(pad.mute,s.muted?'muted':'sound',s.muted?'Activar sonido en TV':'Silenciar la TV')
   pad.mute.setAttribute('aria-pressed',String(!!s.muted))
   pad.next.hidden=!s.hasNext
   paintClock(view)
   if(!view.volume){
    const value=clamp(s.volume??1,0,1)
    tvVolume.value=value
    paintVolume(value)
   }
   const {audio=[],subtitles=[],qualities=[],audioIndex,subtitleIndex,quality}=s.media||{}
   selectTracks('audio',audio.length?[{id:'auto',label:'Predeterminado'},...audio]:[],audioIndex||'auto')
   selectTracks('subtitle',subtitles.length?[{id:'off',label:'Desactivados'},...subtitles]:[],subtitleIndex||'off')
   selectTracks('quality',qualities.length?[{id:'auto',label:'Automática'},{id:'original',label:'Original'},
    ...[...qualities].reverse().map(h=>({id:String(h),label:h+'p'}))]:[],quality||'auto')
  }
  function scheduleRemote(delay){
   clearTimeout(pollTimer)
   if(remoteView&&!document.hidden)pollTimer=setTimeout(readRemote,delay)
  }
  async function readRemote(){
   const view=remoteView
   if(!tvActive(view)||document.hidden)return
   if(reading||view.sending){scheduleRemote(450);return}
   if(!linked()){leaveRemote();return}
   reading=true
   const version=view.version
   try{
    const {state,connected,ack}=await tv.status()
    if(!tvActive(view)||view.version!==version)return
    if(!linked()){leaveRemote();return}
    // Una respuesta anterior a la última orden no debe deshacer un salto.
    if(connected&&view.seq>ack&&Date.now()-view.sentAt<6500)return
    if(view.state?.id!==state?.id)view.seeking=view.volume=false
    view.state=state?{...state,media:{...state.media}}:null
    view.received=true;view.connected=connected;view.time=Date.now()
    if(view.networkError){remoteError.textContent='';view.networkError=false}
    paintRemote(view)
   }catch(err){
    if(!tvActive(view)||view.version!==version)return
    if(!linked()){leaveRemote();return}
    view.networkError=true
    remoteError.textContent=err?.message||'Sin respuesta de la TV. Volviendo a conectar…'
   }finally{
    reading=false
    if(tvActive(view)&&view.version===version)scheduleRemote(2400)
   }
  }
  function leaveRemote(){
   stopRemote();castButton();resetSend()
   if(options.remoteOnly){close();return}
   setupTv()
   sendStatus.dataset.state='ok'
   sendStatus.textContent='Control de TV desconectado.'
  }
  async function command(op,value){
   const view=remoteView
   if(!tvActive(view))return
   if(op!=='disconnect'&&(!view.connected||!view.state))return
   if(view.sending){
    // Agrupa los cambios rápidos sin invertir el orden de los mensajes.
    if(op==='seek'||op==='volume'||op==='disconnect')view.queued={op,value}
    return
   }
   view.sending=true
   if(op==='seek')view.target=value
   view.version++
   remoteError.textContent=''
   clearTimeout(pollTimer)
   try{
    if(op==='disconnect'){
     pad.disconnect.disabled=true
     await tv.disconnect()
     if(tvActive(view))leaveRemote()
     else castButton()
     return
    }
    const result=await tv.command(op,value)
    if(!tvActive(view))return
    view.seq=result.seq
    view.sentAt=Date.now()
    const s=view.state
    s.at=progress(view);view.time=view.sentAt
    if(op==='play'||op==='pause'){s.paused=op==='pause';s.playing=!s.paused}
    if(op==='seek')s.at=value
    if(op==='volume')s.volume=value
    if(op==='mute')s.muted=value
    if(op==='quality'&&s.media)s.media.quality=value
    if((op==='audio'||op==='subtitle')&&s.media)s.media[op+'Index']=value
    paintRemote(view)
   }catch(err){
    if(!tvActive(view))return
    if(!linked()){leaveRemote();return}
    remoteError.textContent=err?.message||'No se pudo enviar la orden a la TV.'
    paintRemote(view)
   }finally{
    view.sending=false
    if(tvActive(view)){
     pad.disconnect.disabled=false
     const next=view.queued
     view.queued=view.target=null
     if(next)command(next.op,next.value)
     else scheduleRemote(550)
    }
   }
  }
  function startRemote(){
   stopRemote()
   const view=remoteView={version:0,state:null,connected:false}
   remote.hidden=false
   remoteError.textContent=''
   paintRemote(view)
   scheduleRemote(0)
  }
  function skipRemote(seconds){
   const view=remoteView
   if(!view?.state)return
   const at=view.queued?.op==='seek'?view.queued.value:view.target??progress(view)
   command('seek',clamp(Math.floor(at)+seconds,0,Math.min(604799,Math.floor(positive(view.state.duration)||604799))))
  }
  function resetSend(){
   tvCode.value=''
   tvCode.removeAttribute('aria-invalid')
   tvCode.disabled=submit.disabled=false
   submit.textContent=tv?'Enviar y controlar':'Enviar a TV'
   sendStatus.textContent=''
   sendStatus.dataset.state=''
  }
  async function sendVideo(e,paired=false){
   e.preventDefault()
   if(!options.canSend||!onSend||submit.disabled||(paired?!linked():sendForm.hidden))return
   const code=paired?'':tvCode.value.trim()
   if(!paired&&!/^[0-9]{6}$/.test(code)){
    tvCode.setAttribute('aria-invalid','true')
    sendStatus.dataset.state='error'
    sendStatus.textContent='Escribe los seis dígitos que aparecen en tu TV.'
    tvCode.focus()
    return
   }
   const current=options
   tvCode.removeAttribute('aria-invalid')
   tvCode.disabled=submit.disabled=pad.send.disabled=true
   submit.textContent='Enviando…'
   sendStatus.textContent=''
   try{
    const result=await onSend(code)
    if(current!==options||!player.open)return
    sendForm.hidden=true
    sendStatus.dataset.state='ok'
    if(result?.remote&&linked()){
     castButton()
     sendStatus.textContent='Video enviado a la TV.'
     if(panel==='cast')setupTv()
     else report('Video enviado a la TV')
    }else if(panel==='cast'){
     sendStatus.textContent='Video enviado. Continúa la reproducción con el control de tu TV.'
     done.focus()
    }
    else report('Video enviado a la TV')
   }catch(err){
    if(current!==options||!player.open)return
    sendStatus.dataset.state='error'
    sendStatus.textContent=err?.message||'No se pudo enviar. Comprueba el código y el perfil de la TV.'
    if(panel!=='cast')report('No se pudo enviar a la TV')
   }finally{
    if(current===options){
     tvCode.value=''
     tvCode.disabled=submit.disabled=pad.send.disabled=false
     submit.textContent=tv?'Enviar y controlar':'Enviar a TV'
    }
   }
  }
  function setupTv(){
   const connected=linked()
   castButton()
   panels.cast.dataset.remote=String(connected)
   castTitle.hidden=mirror.hidden=connected
   done.textContent=connected||options.remoteOnly?'Cerrar':'Entendido'
   if(connected){
    sendForm.hidden=receiver.hidden=true
    startRemote()
    return
   }
   remote.hidden=true
   sendForm.hidden=!options.canSend||!onSend||sendStatus.dataset.state==='ok'
   mirror.open=!options.canSend
   const apple=typeof video.webkitShowPlaybackTargetPicker==='function'
   receiver.hidden=!publicClip()||!(apple||video.remote?.prompt)
   receiver.textContent=apple?'Elegir TV con AirPlay':'Elegir dispositivo'
   const ua=window.navigator?.userAgent||''
   const guide=/iPhone|iPad|iPod|Macintosh/.test(ua)
    ?'En el Centro de control, abre «Duplicar pantalla» y elige tu TV.'
    :/Android/.test(ua)?'Abre los ajustes rápidos y elige «Transmitir pantalla» o «Smart View». Selecciona tu TV.'
    :/Windows/.test(ua)?'Pulsa Windows + K y elige una pantalla inalámbrica. También puedes transmitir esta pestaña desde el menú de Chrome.'
    :'Abre el menú del navegador, busca «Transmitir» y elige esta pestaña. También puedes duplicar la pantalla desde el sistema.'
   mirror.querySelector('p').textContent=guide
   mirror.querySelector('small').textContent='Conecta ambos dispositivos a la misma red. '+(options.privateMedia?'Al duplicar, tu sesión sigue en este dispositivo. Oculta las notificaciones antes de empezar.':'')
  }
  async function sendToTv(){
   if(!publicClip())return
   try{
    if(video.webkitShowPlaybackTargetPicker)video.webkitShowPlaybackTargetPicker()
    else await video.remote.prompt()
    setPanel()
   }catch(e){
    if(e.name!=='NotAllowedError')mirror.querySelector('small').textContent='No se encontró un receptor. Prueba a duplicar la pantalla.'
   }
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
  const loadedAt=t=>ranges.find(r=>t>=r.start&&t<r.end)
  function resetBuffer(){
   if(ranges.length){ranges.length=0;loaded.replaceChildren()}
   tipReady.hidden=true
  }
  function renderBuffer(length,at){
   if(!length||video.readyState===0||video.error){resetBuffer();return}
   const origin=offset(),previous=ranges.length
   let count=0
   try{
    // TimeRanges es una instantánea. La posición de búsqueda puede estar
    // dentro de un hueco, y el navegador puede descartar tramos anteriores.
    const buffer=video.buffered
    for(let i=0;i<buffer.length;i++){
     const start=clamp(buffer.start(i)+origin,0,length)
     const end=clamp(buffer.end(i)+origin,0,length)
     if(!(end>start))continue
     const r=ranges[count]??={el:document.createElement('span')}
     if(r.start!==start||r.end!==end||r.length!==length){
      r.start=start;r.end=end;r.length=length
      r.el.className='sx-buffer-range'
      r.el.dataset.start=String(start)
      r.el.dataset.end=String(end)
      r.el.style.left=start/length*100+'%'
      r.el.style.width=(end-start)/length*100+'%'
     }
     const played=clamp((at-start)/(end-start),0,1)
     if(r.played!==played){
      r.played=played
      r.el.style.setProperty('--sx-range-played',played*100+'%')
     }
     count++
    }
   }catch{
    // Una fuente MediaSource puede desconectarse en mitad de un cambio.
    resetBuffer()
    return
   }
   if(previous!==count){
    ranges.length=count
    loaded.replaceChildren(...ranges.map(r=>r.el))
   }
   if(tipAt!==null)tipReady.hidden=!loadedAt(tipAt)
  }
  function renderTime(){
   const length=duration(),at=clamp(preview??now(),0,length||Infinity)
   const ready=canSeek()
   const intro=positive(options.introEnd)
   skipIntro.hidden=!(intro&&intro<length&&now()<intro&&!video.ended&&video.readyState>0)
   position.disabled=!length
   buttons.rewind.disabled=buttons.forward.disabled=!ready
   timeline.classList.toggle('sx-unknown',!length)
   renderBuffer(length,at)
   if(length){
    if(+position.max!==length)position.max=length
    if(preview===null)position.value=at
    const range=loadedAt(at)
    position.setAttribute('aria-valuetext',clock(at)+' de '+clock(length)+(range?'. Cargado hasta '+clock(range.end):''))
   }else{
    position.removeAttribute('aria-valuetext')
    if(!tip.hidden)closeTip()
   }
   timeline.style.setProperty('--sx-played',length?at/length*100+'%':'0%')
   elapsed.textContent=clock(at)
   total.textContent=length?(showRemaining?'−'+clock(length-at):clock(length)):''
   time.classList.toggle('sx-remaining',showRemaining&&!!length)
   time.setAttribute('aria-label',clock(at)+(length?' de '+clock(length)+'. Quedan '+clock(length-at):''))
  }
  function seek(seconds){
   if(dragging||!canSeek()||!Number.isFinite(seconds))return false
   const target=clamp(seconds,0,duration()||Infinity),at=now()
   // El navegador puede ajustar un destino al último fotograma disponible.
   // Repetir la misma orden desde ese punto no debe solicitar otra descarga.
   if(!video.ended&&(Math.abs(target-at)<.05||target===lastSeek?.target&&at===lastSeek.at)){
    renderTime()
    return false
   }
   stopNext()
   if(onSeek)onSeek(target)
   else video.currentTime=target
   lastSeek={target,at:now()}
   renderTime();show()
   return true
  }
  function skip(delta){
   if(!seek(now()+delta))return
   report((delta>0?'+':'−')+Math.abs(delta)+' s',delta>0?'right':'left')
  }
  // Una sola extracción en curso. Al arrastrar se solicita únicamente el
  // último fotograma pendiente, con caché limitada al título abierto.
  function loadThumbnail(){
   if(inFlight||wanted===null||failures>=3||tip.hidden||frames.has(wanted))return
   const second=wanted,img=document.createElement('img')
   inFlight=img
   img.alt='';img.decoding='async';img.draggable=false
   img.onload=img.onerror=e=>{
    if(inFlight!==img)return
    inFlight=null
    img.onload=img.onerror=null
    const valid=e.type==='load'
    frames.set(second,valid?img:null)
    if(frames.size>18)frames.delete(frames.keys().next().value)
    if(!valid)failures++
    if(wanted===second&&valid&&!tip.hidden)thumb.replaceChildren(img)
    if(wanted!==second)loadThumbnail()
   }
   try{img.src=options.thumbnail(second)}
   catch{img.onerror({type:'error'})}
  }
  function closeTip(){
   clearTimeout(thumbTimer)
   wanted=tipAt=null
   tip.hidden=tipReady.hidden=true
   thumb.replaceChildren()
  }
  function tooltip(t){
   if(!duration()||!Number.isFinite(t))return
   tipAt=t
   tipReady.hidden=!loadedAt(t)
   tip.hidden=false
   tip.style.setProperty('--sx-pointer',clamp(t/duration()*100,0,100)+'%')
   tipTime.textContent=clock(t)
   if(!options.thumbnail||failures>=3)return
   const step=duration()>300?5:1
   const second=clamp(Math.floor(t/step)*step,0,Math.min(604799,Math.ceil(duration())-1))
   if(wanted===second)return
   wanted=second
   clearTimeout(thumbTimer)
   const frame=frames.get(second)
   if(frame)thumb.replaceChildren(frame)
   else{
    thumb.replaceChildren()
    if(frame===undefined)thumbTimer=setTimeout(loadThumbnail,130)
   }
  }
  function finishDrag(confirm){
   const target=preview
   dragging=false;dragPointer=null;preview=null;closeTip()
   if(confirm&&target!==null)seek(target)
   else renderTime()
   show()
  }
  on(position,'pointerdown',e=>{
   if(dragging||e.isPrimary===false||e.button>0||position.disabled)return
   dragging=true;dragPointer=e.pointerId;show()
  })
  on(position,'pointermove',e=>{
   if(dragging&&e.pointerId!==dragPointer)return
   const box=position.getBoundingClientRect()
   tooltip(preview??duration()*clamp((e.clientX-box.left)/box.width,0,1))
  })
  on(position,'pointerleave',()=>{if(!dragging)closeTip()})
  on(position,'input',()=>{preview=+position.value;tooltip(preview);renderTime()})
  // El arrastre nunca inicia una conversión. Solo se confirma el destino final.
  on(position,'change',()=>{if(!dragging&&preview!==null)finishDrag(true)})
  on(root,'pointerup',e=>{if(dragging&&e.pointerId===dragPointer)finishDrag(true)})
  on(root,'pointercancel',e=>{if(dragging&&e.pointerId===dragPointer)finishDrag(false)})
  on(window,'blur',()=>{if(dragging)finishDrag(false)})
  on(position,'blur',()=>{if(dragging||preview!==null)finishDrag(false)})
  on(volume,'input',()=>setVolume(+volume.value))
  on(time,'click',()=>{showRemaining=!showRemaining;renderTime()})
  function syncScreen(){
   const full=fullscreen()===screen||video.webkitDisplayingFullscreen
   screen.classList.toggle('sx-adjustable',fullscreen()===screen)
   if(fullscreen()!==screen)resetLevel(true)
   decorate(buttons.full,full?'leave':'fullscreen',full?'Salir de pantalla completa (F)':'Pantalla completa (F)')
   if(fullscreen()===screen)buttons.full.title+=' · Desliza arriba o abajo. Brillo a la izquierda y volumen a la derecha.'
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
  function stopNext(offer=false){
   clearTimeout(nextTimer)
   countdown.hidden=true
   if(options.autoNext)next.hidden=!(offer&&video.ended&&options.hasNext)
  }
  const close=()=>{stopNext();onClose?onClose():player.close()}
  const nextEpisode=()=>{stopNext();if(options.hasNext)onNext?.()}
  function countdownTick(){
   if(countdown.hidden||!player.open||!video.ended)return
   if(document.hidden){stopNext(true);return}
   if(remaining<=0){nextEpisode();return}
   runNext.querySelector('span').textContent='Ver ahora · '+remaining+' s'
   countdown.style.setProperty('--sx-count',remaining/8*100+'%')
   remaining--
   nextTimer=setTimeout(countdownTick,1000)
  }
  function beginNext(){
   if(!options.autoNext||!options.hasNext||!player.open)return
   if(submit.disabled){stopNext(true);return}
   stopNext()
   setPanel()
   countdown.querySelector('strong').textContent=options.nextTitle||''
   countdown.hidden=false
   remaining=8
   countdownTick()
  }
  const actions={
   play:togglePlay,rewind:()=>skip(-10),forward:()=>skip(10),mute,
   next:nextEpisode,pip:togglePip,full:toggleFull
  }
  for(const [name,box] of Object.entries(panels)){
   buttons[name].setAttribute('aria-controls',box.id)
   actions[name]=e=>{
    if(name==='subtitles'&&!options.media){toggleSubtitles();return}
    setPanel(panel===name?'':name,e.detail===0)
   }
  }
  for(const [name,action] of Object.entries(actions))on(buttons[name],'click',action)
  on(next,'click',nextEpisode)
  on(skipIntro,'click',()=>seek(options.introEnd))
  on(cancelNext,'click',()=>{stopNext(true);next.focus()})
  on(runNext,'click',nextEpisode)
  on(receiver,'click',sendToTv)
  on(sendForm,'submit',sendVideo)
  on(pad.send,'click',e=>sendVideo(e,true))
  on(pad.play,'click',()=>command(remoteView?.state?.paused?'play':'pause'))
  on(pad.rewind,'click',()=>skipRemote(-10))
  on(pad.forward,'click',()=>skipRemote(10))
  on(pad.mute,'click',()=>command('mute',!remoteView?.state?.muted))
  for(const op of ['next','stop','disconnect'])on(pad[op],'click',()=>command(op))
  for(const op of ['audio','subtitle','quality'])on(pad[op],'change',()=>command(op,pad[op].value))
  for(const [input,kind,op] of [[tvPosition,'seeking','seek'],[tvVolume,'volume','volume']]){
   on(input,'input',()=>{
    if(!remoteView?.state)return
    remoteView[kind]=true
    if(op==='seek')paintClock(remoteView)
    else paintVolume(+input.value)
   })
   on(input,'change',()=>{
    if(!remoteView?.state)return
    remoteView[kind]=false
    command(op,+input.value)
   })
   for(const event of ['blur','pointercancel'])on(input,event,()=>{
    if(!remoteView?.[kind])return
    remoteView[kind]=false
    paintRemote(remoteView)
   })
  }
  on(root,'visibilitychange',()=>{
   if(document.hidden){clearTimeout(pollTimer);clearTimeout(clockTimer)}
   else if(remoteView)scheduleRemote(0)
  })
  on(done,'click',()=>setPanel('',true))
  on(ui,'click',e=>{
   const b=e.target.closest('[data-choice]')
   if(!b||b.disabled)return
   setPanel('',e.detail===0)
   if(b.getAttribute('aria-pressed')!=='true')onSelect?.(b.dataset.choice,b.dataset.value)
  })
  on(back,'click',close)
  on(errorBack,'click',close)
  on(compat,'click',()=>onCompat?.())
  on(rates,'click',e=>{
   const b=e.target.closest('[data-rate]')
   if(!b)return
   rate=+b.dataset.rate
   video.defaultPlaybackRate=video.playbackRate=rate
   syncRate();setPanel('',e.detail===0)
  })
  on(screen,'pointerdown',e=>{
   if(options.remoteOnly)return
   if(panel==='cast'&&gesture.contains(e.target))touchAt=Date.now()
   if(panel&&!panels[panel].contains(e.target)&&!buttons[panel].contains(e.target))setPanel()
   if(!gesture.contains(e.target)||e.pointerType==='mouse')show()
  })
  on(screen,'pointermove',e=>{if(e.pointerType==='mouse')show()})
  on(screen,'focusin',e=>{if(e.target!==screen)show()})
  on(screen,'focusout',()=>{if(player.open)show()})
  on(gesture,'pointerup',e=>{
   if(finishAdjustment(e))return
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
   if(panel){e.preventDefault();setPanel('',true)}
   else if(!countdown.hidden){e.preventDefault();stopNext(true)}
   else if(fullscreen()===screen){e.preventDefault();toggleFull()}
  })
  let tvControl
  function navigateTv(e,key){
   const active=root.activeElement
   const horizontal=key==='arrowleft'||key==='arrowright'
   const dir=key==='arrowleft'||key==='arrowup'?-1:1
   const surface=panel?panels[panel]:!error.hidden?error:screen
   const targets=[...surface.querySelectorAll('button:enabled,input:enabled,select:enabled,summary')]
    .filter(el=>el.getClientRects().length&&getComputedStyle(el).visibility==='visible')
   if(!targets.includes(active)){
    if(!panel&&error.hidden&&horizontal&&!options.remoteOnly)return false
    const preferred=!countdown.hidden?runNext:!next.hidden?next:dir<0?back:buttons.play
    const focus=targets.includes(preferred)?preferred:targets[0]
    focus?.focus()
    return true
   }
   // La barra ocupa todo el ancho. Solo se llega a ella subiendo desde los botones.
   if(!panel&&error.hidden&&!options.remoteOnly){
    if(active===position){
     if(horizontal)skip(dir*10)
     else (dir<0?back:targets.includes(tvControl)?tvControl:buttons.play).focus()
     return true
    }
    if(active.closest('.sx-player-row')){
     tvControl=active
     if(horizontal){
      const row=targets.filter(el=>el.matches('button')&&el.closest('.sx-player-row'))
       .sort((a,b)=>a.getBoundingClientRect().left-b.getBoundingClientRect().left)
      row[row.indexOf(active)+dir]?.focus()
     }else if(dir<0){
      (targets.includes(position)?position:back).focus()
     }else screen.focus({preventScroll:true})
     return true
    }
   }
   if(active.matches('select')||horizontal&&active.matches('input'))return false
   // El mando recorre la geometría real, incluidos los menús de varias columnas.
   const center=el=>{
    const rect=el.getBoundingClientRect()
    return [rect.left+rect.width/2,rect.top+rect.height/2,rect.width]
   }
   const [x,y]=center(active)
   let closest,score=Infinity
   for(const el of targets){
    if(el===active)continue
    const [cx,cy,width]=center(el)
    const ahead=dir*(horizontal?cx-x:cy-y)
    if(ahead<5)continue
    const across=horizontal?Math.abs(cy-y):Math.max(0,Math.abs(cx-x)-width/2)
    const distance=ahead+across*3
    if(distance<score){score=distance;closest=el}
   }
   closest?.focus()
   return true
  }
  on(root,'keydown',e=>{
   if(!player.open||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey)return
   const key=e.key.toLowerCase()
   if(key==='escape'&&panel){e.preventDefault();setPanel('',true);return}
   if(key==='escape'&&!countdown.hidden){e.preventDefault();stopNext(true);return}
   if(lounge()){
    if(key==='escape'){
     e.preventDefault()
     if(fullscreen()===screen)toggleFull()
     else close()
     return
    }
    if(['enter','ok','select','accept'].includes(key)){
     const active=root.activeElement
     if(active?.matches('input,select'))return
     e.preventDefault()
     if(e.repeat)return
     if(active?.matches('button,summary'))active.click()
     else if(!panel&&!options.remoteOnly&&error.hidden)togglePlay()
     return
    }
    if(!e.shiftKey&&['arrowup','arrowdown','arrowleft','arrowright'].includes(key)){
     show()
     if(navigateTv(e,key)){e.preventDefault();return}
     if(e.target!==position&&e.target.matches?.('input,select'))return
    }
   }
   if(!error.hidden||panel||options.remoteOnly)return
   if(key==='enter'&&[screen,video,player].includes(e.target)){
    e.preventDefault()
    if(!e.repeat)togglePlay()
    return
   }
   if(e.target===volume&&['arrowup','arrowdown','arrowleft','arrowright','home','end'].includes(key))return
   if(key===' '&&e.target.closest?.('button:focus-visible'))return
   if(fullscreen()===screen&&(key==='arrowup'||key==='arrowdown')){
    const step=key==='arrowup' ? .05 : -.05
    e.preventDefault()
    adjust(e.shiftKey?'brightness':'volume',(e.shiftKey?brightness:video.muted?0:video.volume)+step,true)
    show()
    return
   }
   const shortcuts={
    ' ':togglePlay,k:togglePlay,m:mute,f:toggleFull,c:toggleSubtitles,
    mediaplaypause:togglePlay,mediaplay:()=>{if(video.paused)togglePlay()},mediapause:()=>video.pause(),
    mediatracknext:nextEpisode,mediarewind:()=>skip(-10),mediafastforward:()=>skip(10),
    arrowleft:()=>skip(-10),j:()=>skip(-10),arrowright:()=>skip(10),l:()=>skip(10),
    arrowup:()=>setVolume(video.volume+.05),arrowdown:()=>setVolume(video.volume-.05),
    home:()=>seek(0),end:()=>{if(duration())seek(duration())}
   }
   const action=shortcuts[key]
   if(!action)return
   e.preventDefault()
   if(e.repeat&&!key.startsWith('arrow')&&!['j','l','mediafastforward','mediarewind'].includes(key))return
   action();show()
  })
  for(const event of ['fullscreenchange','webkitfullscreenchange'])on(root,event,syncScreen)
  for(const event of ['enterpictureinpicture','leavepictureinpicture','webkitbeginfullscreen','webkitendfullscreen'])on(video,event,syncScreen)
  for(const event of ['durationchange','timeupdate','progress','seeking','seeked','loadeddata','canplay','error'])on(video,event,renderTime)
  on(video,'emptied',()=>{
   resetBuffer()
   position.removeAttribute('aria-valuetext')
   closeTip()
  })
  for(const event of ['play','pause','ended'])on(video,event,()=>{syncPlay();show()})
  on(video,'ended',beginNext)
  for(const event of ['play','seeking','loadstart','error','emptied'])on(video,event,()=>stopNext())
  on(root,'visibilitychange',()=>{if(document.hidden&&!countdown.hidden)stopNext(true)})
  for(const event of ['waiting','seeking','loadstart'])on(video,event,()=>busy(true))
  for(const event of ['playing','canplay','ended','error','emptied'])on(video,event,()=>{
   busy(false)
   if(event==='error')show()
  })
  on(video,'loadedmetadata',()=>{video.playbackRate=rate;setSubtitles();renderTime()})
  on(video,'volumechange',syncAudio)
  function sync(changes={}){
   Object.assign(options,changes)
   if('media' in changes||'compatible' in changes)syncMedia()
   syncPlay();syncAudio();syncRate();renderTime()
  }
  function clear(){
   for(const timer of [idleTimer,busyTimer,feedbackTimer,tapTimer,mouseTimer])clearTimeout(timer)
   stopNext();closeTip();frames.clear();failures=0;resetSend();resetLevel();stopRemote()
   if(inFlight){inFlight.onload=inFlight.onerror=null;inFlight.removeAttribute('src');inFlight=null}
   resetBuffer()
   dragging=false;dragPointer=preview=lastSeek=previousTap=null
   panel='';previousSubtitle='off'
   for(const [id,box] of Object.entries(panels)){box.hidden=true;buttons[id].setAttribute('aria-expanded','false')}
   loading.hidden=skipIntro.hidden=true
   feedback.textContent=''
  }
  function reset(config){
   clear()
   tvControl=null
   options={...config}
   screen.classList.toggle('sx-remote-only',!!options.remoteOnly)
   castButton()
   title.textContent=options.title||''
   buttons.next.hidden=!options.hasNext
   buttons.pip.hidden=!pipSupported
   buttons.full.hidden=!enter&&!video.webkitEnterFullscreen
   syncMedia();sync();syncScreen();show()
  }
  function closed(){
   resetLevel(true)
   if(fullscreen()===screen&&leave)Promise.resolve(leave.call(root)).catch(()=>{})
   if(root.pictureInPictureElement===video)root.exitPictureInPicture().catch(()=>{})
   clear()
  }
  on(player,'close',closed)
  function destroy(){
   stop.abort();closed()
   video.controls=true
   buttons.cast.remove()
   ui.remove()
   screen.replaceWith(...screen.childNodes)
   player.classList.remove('sx-player')
  }
  title.after(buttons.cast)
  decorate(back,'back','Volver al catálogo')
  player.setAttribute('aria-labelledby','now')
  screen.append(...player.childNodes,ui)
  player.append(screen)
  player.classList.add('sx-player')
  video.controls=false
  return {reset,sync,show,hide,destroy,openTV:()=>setPanel('cast')}
 }
 return {create}
})()
