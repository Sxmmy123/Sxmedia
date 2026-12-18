'use strict'
// El reloj del reproductor siempre representa la película completa, incluso
// cuando FFmpeg entrega un fragmento que comienza en el segundo solicitado.
window.SxWatch={
 create({address,request,notice,viewer,onReturn,canSend,library}){
  const player=document.querySelector('#player'),video=player.querySelector('video')
  const error=player.querySelector('#playerror'),next=player.querySelector('#next')
  let item,following,converted=false,offset=0,ready=false,startedAt=0
  let lastSave=0,revision=0,seekTimer,desired=null,pausedSeek=false
  let saving=false,waiting=null,sent=false
  let tracks,probing=false,session=0,forceCompatible=false
  let audio='auto',subtitle='off',quality='auto',resolution='auto'
  let slowTimer,networkTimer,lastAdapt=0,lastWait=0
  let stream=null,nativeOnly=false,wantsPlay=false
  const connection=window.navigator?.connection
  const heights=[480,720,1080]
  // El receptor de TV no tiene la sesión del navegador ni el canal cifrado.
  // Evitamos entregar al selector nativo una dirección privada del visor.
  video.disableRemotePlayback=true
  video.setAttribute('x-webkit-airplay','deny')
  const positive=v=>Number.isFinite(v)&&v>0
  const length=()=>!converted&&positive(video.duration)?video.duration:item?.sourceDuration||item?.duration||0
  const position=()=>desired??(ready?offset+video.currentTime:startedAt)
  function screenTitle(x){
   if(!x?.series)return x?.title
   const season=x.section||(x.season?'T'+x.season:'')
   const number=x.episode&&!/^Episodio \d+$/i.test(x.title)?'E'+x.episode:''
   return [x.showTitle||x.series,[season,number].filter(Boolean).join(' '),x.title].filter(Boolean).join(' · ')
  }
  // Evita que una actualización anterior pise la posición de un salto posterior.
  async function flush(){
   if(saving)return
   saving=true
   while(waiting){
    const data=waiting
    waiting=null
    try{await request('state',data)}catch(e){notice(e.message)}
   }
   saving=false
  }
  function persist(ended=false){
   const duration=length()
   if(sent||!item||!ready||!positive(duration)||duration>604800||error.hidden===false)return
   const at=ended?duration:Math.max(0,Math.min(position(),duration))
   if(!ended&&at===0&&video.readyState===0)return
   lastSave=Date.now()
   const watched=at>=duration*.97
   Object.assign(item,{duration,at:watched?0:at,watched,updated:lastSave})
   const data={id:item.id,viewer:viewer(),at,duration}
   if(waiting&&waiting.id!==data.id)request('state',waiting).catch(()=>{})
   waiting=data
   flush()
  }
  const available=()=>heights.filter(h=>!tracks?.qualities||tracks.qualities.includes(h))
  const chosenSubtitle=()=>tracks?.subtitles.find(t=>String(t.index)===subtitle&&t.supported)
  const fileAudio=()=>tracks?.audio.find(t=>t.default)?.index??tracks?.audio[0]?.index
  const autoAudio=()=>tracks?.preferredAudio??fileAudio()
  const currentAudio=()=>audio!=='auto'?audio:String((quality==='original'?fileAudio():autoAudio())??'auto')
  // Algunos navegadores reproducen la primera pista del MP4 aunque otra esté
  // marcada por defecto. En caso de discrepancia, el servidor elige la pista.
  const needsAudioConversion=()=>tracks?.preferredAudio!=null&&
   (tracks.preferredAudio!==fileAudio()||tracks.preferredAudio!==tracks.audio[0].index)
  function media(){
   const subtitles=item.sub?[{id:'external',label:'Español · externo'}]:[]
   for(const t of tracks?.subtitles||[])subtitles.push({id:String(t.index),label:t.label,disabled:!t.supported})
   return {
    pending:probing,audio:(tracks?.audio||[]).map(t=>({id:String(t.index),label:t.label,default:t.default})),
    subtitles,qualities:item.compat?available():[],audioIndex:currentAudio(),subtitleIndex:subtitle,quality,
    resolution:converted&&resolution!=='auto'?resolution:0
   }
  }
  function captions(){
   video.replaceChildren()
   const embedded=chosenSubtitle()
   if(!embedded&&!(subtitle==='external'&&item.sub))return
   const path=embedded?'embedded/'+item.id+'/'+embedded.index+'/'+offset:'sub/'+item.id+(offset?'/'+offset:'')
   const track=document.createElement('track')
   Object.assign(track,{kind:'subtitles',label:embedded?.label||'Español',srclang:embedded?.language||'es',src:address(path),default:true})
   track.onerror=()=>{
    if(track.parentNode!==video)return
    subtitle='off'
    track.remove()
    controls.sync({media:media()})
    notice('No se pudo abrir esta pista de subtítulos.')
   }
   video.append(track)
   if(track.track)track.track.mode='showing'
  }
  function networkLimit(){
   const {downlink,effectiveType,saveData}=connection||{}
   if(saveData||['slow-2g','2g'].includes(effectiveType)||positive(downlink)&&downlink<2.5)return 480
   if(effectiveType==='3g'||positive(downlink)&&downlink<6)return 720
   if(positive(downlink)&&downlink<10)return 1080
   return 0
  }
  function format(limit=networkLimit()){
   if(!item.compat||quality==='original')return {convert:false,height:'auto'}
   const ceiling=quality==='auto'?limit:+quality
   const height=available().filter(h=>h<=ceiling).pop()
   const convert=forceCompatible||audio!=='auto'||needsAudioConversion()||!!height||['MKV','AVI'].includes(item.ext)
   return {convert,height:height?String(height):'auto'}
  }
  function updateSource(limit){
   clearTimeout(seekTimer)
   const at=position(),resume=desired!==null?!pausedSeek:!video.paused
   const {convert,height}=format(limit)
   converted=convert;resolution=height
   source(at,resume,false)
  }
  function choose(type,id){
   if(!item)return
   if(type==='subtitle'){
    if(id!=='off'&&!media().subtitles.some(t=>t.id===id&&!t.disabled))return
    subtitle=id;captions();controls.sync({media:media()})
    return
   }
   if(!item.compat)return
   if(type==='audio'){
    if(id!=='auto'&&!tracks?.audio.some(t=>String(t.index)===id))return
    if(id===currentAudio()||id==='auto'&&audio==='auto'&&quality!=='original')return
    audio=id===String(autoAudio())?'auto':id
    if(quality==='original')quality='auto'
   }else if(type==='quality'){
    if(!['auto','original',...available().map(String)].includes(id))return
    if(quality===id)return
    quality=id
    if(id==='original'){audio='auto';forceCompatible=false}
    const target=format()
    if(target.convert===converted&&target.height===resolution){
     controls.sync({media:media()})
     return
    }
   }else return
   updateSource()
  }
  // Una espera prolongada permite bajar un nivel aunque el navegador no
  // publique métricas de red. Nunca se cambia la calidad elegida manualmente.
  function adapt(stalled){
   if(!item?.compat||quality!=='auto'||!ready||desired!==null||video.ended||video.seeking)return
   // Una estimación de red fluctuante no debe vaciar una reserva útil.
   if(!stalled&&!connection?.saveData&&loaded(video.currentTime,10))return
   const active=+resolution||tracks?.height||video.videoHeight||Infinity
   let limit=networkLimit()
   if(stalled){
    if(video.paused||video.readyState>=3||Date.now()-lastAdapt<15000)return
    const lower=available().filter(h=>h<active).pop()
    if(!lower)return
    limit=Math.min(limit||Infinity,lower)
   }
   const target=format(limit)
   if(target.height===resolution&&target.convert===converted)return
   if(!converted&&target.height!=='auto'&&active<=+target.height)return
   lastAdapt=Date.now()
   updateSource(limit)
  }
  connection?.addEventListener?.('change',()=>{
   clearTimeout(networkTimer)
   networkTimer=setTimeout(()=>adapt(false),3500)
  })
  video.addEventListener('waiting',()=>{
   clearTimeout(slowTimer)
   if(quality!=='auto'||!ready||video.paused||video.seeking||desired!==null)return
   const now=Date.now(),repeated=lastWait&&now-lastWait<15000
   lastWait=now
   slowTimer=setTimeout(()=>adapt(true),repeated?1000:2500)
  })
  video.addEventListener('playing',()=>clearTimeout(slowTimer))
  async function probe(x,ticket){
   if(!x.compat)return
   try{
    const data=await request('tracks/'+x.id)
    if(ticket!==session)return
    const valid=t=>Number.isInteger(t.index)&&t.index>=0&&t.index<64
    tracks={...data,audio:(data.audio||[]).filter(valid),subtitles:(data.subtitles||[]).filter(valid)}
    if(!tracks.audio.some(t=>t.index===tracks.preferredAudio))tracks.preferredAudio=null
    if(positive(data.duration))x.sourceDuration=data.duration
    if(!x.introEnd&&positive(data.introEnd)&&data.introEnd<x.sourceDuration){
     x.introEnd=data.introEnd
     controls.sync({introEnd:x.introEnd})
    }
   }catch{
    if(ticket!==session)return
    if(converted&&!x.sourceDuration){
     try{
      const data=await request('duration/'+x.id)
      if(positive(data.duration))x.sourceDuration=data.duration
     }catch{}
    }
   }
   if(ticket!==session)return
   probing=false
   // Una conversión en curso ya usa la pista preferida. Solo sustituimos
   // el original si hace falta y el usuario no ha elegido otro modo.
   if(!converted&&quality!=='original'&&audio==='auto'&&needsAudioConversion()){
    updateSource()
    return
   }
   if(converted&&!length())notice('No se pudo leer la duración. Puedes avanzar con los botones de 10 segundos.')
   controls.sync({duration:length(),media:media()})
  }
  function source(at,resume,reset){
   const x=item,token=++revision
   stream?.stop()
   stream=null
   clearTimeout(seekTimer)
   clearTimeout(slowTimer)
   ready=false
   wantsPlay=resume
   desired=null
   lastSave=Date.now()
   startedAt=Math.max(0,Math.min(604799,at||0))
   if(converted)startedAt=Math.floor(startedAt)
   offset=converted?startedAt:0
   const rate=video.playbackRate
   error.hidden=next.hidden=true
   // Si el dispositivo rechazó el MKV reempaquetado, una altura explícita
   // obliga al servidor a recodificarlo incluso al volver al segundo cero.
   const height=nativeOnly&&x.ext==='MKV'&&resolution==='auto'&&!offset?'1080':resolution
   const suffix=height==='auto'&&audio==='auto'?(offset?'/'+offset:''):'/'+offset+'/'+height+'/'+audio
   const url=address(converted?'compatible/'+x.id+suffix:'video/'+x.id)
   video.preload=connection?.saveData?'metadata':'auto'
   if(converted&&!nativeOnly){
    try{stream=window.SxCarga?.conectar(video,url,()=>{if(token===revision)retryNative()})}
    catch{nativeOnly=true}
   }
   if(!stream)video.src=url
   captions()
   video.playbackRate=rate
   if(reset){
    controls.reset({videoId:x.id,title:screenTitle(x),hasNext:!!following,autoNext:!!following,
      nextTitle:screenTitle(following),introEnd:x.introEnd,privateMedia:true,canSend:!!canSend?.(),media:media(),
      thumbnail:x.compat?second=>address('thumb/'+x.id+'/'+second):null,
      canCompat:!!x.compat,compatible:converted,duration:x.sourceDuration||x.duration||0,offset,pending:startedAt})
   }else controls.sync({offset,pending:startedAt,compatible:converted,duration:length(),media:media()})
   if(!player.open)player.showModal()
   controls.show()
   if(resume)video.play().catch(e=>{
    if(token===revision&&e.name==='NotAllowedError')controls.show()
   })
   else if(!stream)video.load()
   if(reset)probe(x,session)
  }
  function retryNative(){
   if(!item||nativeOnly)return
   nativeOnly=true
   const at=position(),resume=desired!==null?!pausedSeek:wantsPlay
   source(at,resume,false)
  }
  function loaded(local,margin=0){
   const ranges=video.buffered
   for(let i=0;i<ranges.length;i++){
    if(local>=ranges.start(i)&&local+margin<ranges.end(i))return true
   }
   return false
  }
  function seek(seconds){
   if(!item||!Number.isFinite(seconds))return
   const total=length()
   const target=Math.max(0,Math.min(seconds,total?Math.max(0,total-.15):604799))
   if(!converted&&(!ready||!positive(video.duration))){
    startedAt=target
    controls.sync({pending:target})
    return
   }
   // Nunca se adelanta el origen del fragmento para simular un cambio del
   // reloj. Mientras se agrupan pulsaciones, los rangos siguen siendo reales.
   clearTimeout(seekTimer)
   const jump=()=>{
    const replay=video.ended||desired!==null&&!pausedSeek&&video.paused
    desired=null
    video.currentTime=target-offset
    controls.sync({offset,pending:null,duration:total})
    if(replay)video.play().catch(()=>{})
   }
   if(ready&&(loaded(target-offset)||!converted&&!video.buffered.length&&!video.seeking))return jump()
   if(desired===null)pausedSeek=video.paused&&!video.ended
   desired=target
   controls.sync({offset,pending:desired,duration:total})
   seekTimer=setTimeout(()=>{
    if(!item||desired===null)return
    // Puede haber llegado otro fragmento mientras se pulsaba +10.
    if(!converted||ready&&loaded(target-offset))jump()
    else source(desired,!pausedSeek,false)
   },converted?220:145)
  }
  function play(x,nextItem=null,fromStart=false,initialAt=x?.at){
   if(!x)return
   if(item)persist()
   clearTimeout(seekTimer)
   clearTimeout(networkTimer)
   item=x;following=nextItem;session++;sent=false;nativeOnly=false
   tracks=null;probing=!!x.compat;forceCompatible=false;lastAdapt=lastWait=0
   audio='auto';subtitle=x.sub?'external':'off';quality='auto'
   const initial=format()
   converted=initial.convert;resolution=initial.height
   source(fromStart?0:initialAt,true,true)
  }
  function changeMode(retry=false){
   if(!item?.compat)return
   clearTimeout(seekTimer)
   const at=position(),resume=retry||!video.paused
   converted=!converted
   forceCompatible=converted;quality=converted?'auto':'original'
   audio='auto';resolution=converted?format().height:'auto'
   source(at,resume,false)
  }
  // El reloj enviado al mando es el de la película original, no el del fragmento convertido.
  function screenState(){
   if(!item||!player.open||!error.hidden)return null
   const m=media()
   const compact=list=>list.slice(0,16).map(t=>({id:t.id,label:String(t.label||'').slice(0,44),disabled:!!t.disabled}))
   return {id:item.id,at:Math.max(0,Math.min(604800,position()||0)),duration:Math.min(604800,length()),
    paused:video.paused,playing:ready&&!video.paused&&!video.ended&&video.readyState>=2,
    volume:video.volume,muted:video.muted,hasNext:!!following,
    media:{...m,audio:compact(m.audio),subtitles:compact(m.subtitles)}}
  }
  async function applyRemote(cmd,valid){
   const {op,value}=cmd
   if(op==='load'){
    const x=await library.resolve(cmd.id)
    if(valid())play(x,library.next(x),false,cmd.at)
    return
   }
   if(!item||!player.open)return
   if(op==='play'){
    if(desired!==null)pausedSeek=false
    else await video.play().catch(()=>notice('Pulsa Reproducir en la TV para permitir el video.'))
   }else if(op==='pause'){
    if(desired!==null)pausedSeek=true
    video.pause()
   }else if(op==='seek')seek(value)
   else if(op==='volume'){video.volume=value;video.muted=value===0}
   else if(op==='mute')video.muted=value
   else if(op==='next'&&following)onReturn(following)
   else if(op==='stop')player.close()
   else if(['subtitle','audio','quality'].includes(op))choose(op,value)
  }
  function pauseHere(id){
   if(!item||item.id!==id||!player.open)return
   sent=true
   if(desired!==null)pausedSeek=true
   video.pause()
  }
  function openRemote(){
   if(!tv?.linked())return
   if(!player.open){
    error.hidden=next.hidden=true
    controls.reset({title:'Control de TV',remoteOnly:true,privateMedia:true,canSend:true})
    player.showModal()
   }
   controls.openTV()
  }
  function remoteArt(movie){
   if(!player.open||item||!movie)return
   const art=address((movie.frame||movie.cover?'backdrop/':'poster/')+movie.id)
   if(video.getAttribute('poster')!==art)video.setAttribute('poster',art)
  }
  const tv=library&&window.SxTV?.create({request,viewer,canSend,notice,library:{...library,art:remoteArt},openRemote,
   report:screenState,apply:applyRemote,pauseHere})
  async function sendToProfile(code){
   if(!item||!canSend?.())throw Error('Este perfil no permite enviar videos a la TV.')
   const ticket=session
   const id=item.id,at=Math.max(0,Math.min(604799,Math.floor(position())))
   if(tv)return tv.send(code,id,at)
   await request('family',{action:'cast',code,id,at})
   if(ticket===session)pauseHere(id)
  }
  async function receive({id,at,link}){
   const x=id?await library.resolve(id):null
   return ()=>{
    if(x)play(x,library.next(x),false,at)
    tv?.accept(link)
   }
  }
  function select(x,following,fromStart){
   if(!tv?.linked())return play(x,following,fromStart)
   const at=fromStart?0:Math.max(0,Math.min(604799,Math.floor(x.at||0)))
   tv.load(x.id,at).then(openRemote).catch(e=>notice(e.message))
  }
  const controls=window.SxPlayer.create({
   player,video,tv,onSeek:seek,onClose:()=>player.close(),onCompat:changeMode,onSelect:choose,onSend:sendToProfile,
   onNext:()=>{if(following)onReturn(following)}
  })
  video.addEventListener('loadedmetadata',()=>{
   if(!item)return
   if(!converted&&positive(video.duration)){
    item.sourceDuration=video.duration
    if(startedAt>0&&startedAt<video.duration)video.currentTime=startedAt
   }
   ready=true
   controls.sync({duration:length(),offset,pending:desired})
  })
  video.addEventListener('timeupdate',()=>{if(!video.paused&&Date.now()-lastSave>5000)persist()})
  video.addEventListener('seeked',()=>{if(video.paused&&ready)persist()})
  video.addEventListener('pause',()=>{
   if(!video.error)wantsPlay=false
   if(desired!==null&&!video.ended)pausedSeek=true
   if(!video.ended&&video.readyState>0)persist()
  })
  video.addEventListener('ended',()=>{persist(true);controls.show()})
  video.addEventListener('play',()=>{wantsPlay=true;if(desired!==null)pausedSeek=false;sent=false;next.hidden=true})
  video.addEventListener('error',()=>{
   if(!item||!video.error)return
   if(stream||converted&&!nativeOnly&&item.ext==='MKV'&&!offset&&resolution==='auto'){retryNative();return}
   if(item.compat&&!converted){changeMode(true);return}
   error.hidden=false
   controls.show()
  })
  player.addEventListener('close',()=>{
   clearTimeout(seekTimer);clearTimeout(slowTimer);clearTimeout(networkTimer)
   persist()
   session++;revision++
   stream?.stop()
   stream=null
   item=following=desired=null
   ready=false
   video.pause()
   video.removeAttribute('src')
   video.removeAttribute('poster')
   video.replaceChildren()
   video.load()
   onReturn()
  })
  window.addEventListener('pagehide',()=>persist())
  document.addEventListener('visibilitychange',()=>{if(document.hidden)persist()})
  return {play:select,receive,tv,active:()=>!!item}
 }
}
