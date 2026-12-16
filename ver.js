'use strict'
// El reloj del reproductor siempre representa la película completa, incluso
// cuando FFmpeg entrega un fragmento que comienza en el segundo solicitado.
window.SxWatch={
 create({address,request,notice,viewer,onReturn,canSend}){
  const player=document.querySelector('#player'),video=player.querySelector('video')
  const error=player.querySelector('#playerror'),next=player.querySelector('#next')
  let item,following,converted=false,offset=0,ready=false,startedAt=0
  let lastSave=0,revision=0,seekTimer,desired=null,pausedSeek=false
  let saving=false,waiting=null
  let tracks,probing=false,session=0,forceCompatible=false
  let audio='auto',subtitle='off',quality='auto',resolution='auto'
  let slowTimer,networkTimer,lastAdapt=0
  const connection=window.navigator?.connection
  const heights=[480,720,1080]
  // El receptor de TV no tiene la sesión del navegador ni el canal cifrado.
  // Evitamos entregar al selector nativo una dirección privada del visor.
  video.disableRemotePlayback=true
  video.setAttribute('x-webkit-airplay','deny')
  const positive=v=>Number.isFinite(v)&&v>0
  const length=()=>!converted&&positive(video.duration)?video.duration:item?.sourceDuration||item?.duration||0
  const position=()=>desired??(ready?offset+video.currentTime:startedAt)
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
   if(!item||!ready||!positive(duration)||duration>604800||error.hidden===false)return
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
  function media(){
   const subtitles=item.sub?[{id:'external',label:'Español · externo'}]:[]
   for(const t of tracks?.subtitles||[])subtitles.push({id:String(t.index),label:t.label,disabled:!t.supported})
   return {
    pending:probing,audio:(tracks?.audio||[]).map(t=>({id:String(t.index),label:t.label,default:t.default})),
    subtitles,qualities:item.compat?available():[],audioIndex:audio,subtitleIndex:subtitle,quality,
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
   const convert=forceCompatible||audio!=='auto'||!!height||['MKV','AVI'].includes(item.ext)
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
    audio=id
    if(quality==='original')quality='auto'
   }else if(type==='quality'){
    if(!['auto','original',...available().map(String)].includes(id))return
    quality=id
    if(id==='original'){audio='auto';forceCompatible=false}
   }else return
   updateSource()
  }
  // Una espera prolongada permite bajar un nivel aunque el navegador no
  // publique métricas de red. Nunca se cambia la calidad elegida manualmente.
  function adapt(stalled){
   if(!item?.compat||quality!=='auto'||!ready||desired!==null||video.ended||video.seeking)return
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
   if(quality==='auto'&&ready&&!video.seeking)slowTimer=setTimeout(()=>adapt(true),5000)
  })
  video.addEventListener('playing',()=>clearTimeout(slowTimer))
  async function probe(x,ticket){
   if(!x.compat)return
   try{
    const data=await request('tracks/'+x.id)
    if(ticket!==session)return
    const valid=t=>Number.isInteger(t.index)&&t.index>=0&&t.index<64
    tracks={...data,audio:(data.audio||[]).filter(valid),subtitles:(data.subtitles||[]).filter(valid)}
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
   if(converted&&!length())notice('No se pudo leer la duración. Puedes avanzar con los botones de 10 segundos.')
   controls.sync({duration:length(),media:media()})
  }
  function source(at,resume,reset){
   const x=item,token=++revision
   clearTimeout(slowTimer)
   ready=false
   desired=null
   lastSave=Date.now()
   startedAt=Math.max(0,Math.min(604799,at||0))
   if(converted)startedAt=Math.floor(startedAt)
   offset=converted?startedAt:0
   const rate=video.playbackRate
   error.hidden=next.hidden=true
   const suffix=resolution==='auto'&&audio==='auto'?(offset?'/'+offset:''):'/'+offset+'/'+resolution+'/'+audio
   video.src=address(converted?'compatible/'+x.id+suffix:'video/'+x.id)
   captions()
   video.playbackRate=rate
   if(reset){
    controls.reset({title:x.series?x.series+' · '+x.title:x.title,hasNext:!!following,autoNext:!!following,
      nextTitle:following?.title,introEnd:x.introEnd,privateMedia:true,canSend:!!canSend?.(),media:media(),
      thumbnail:x.compat?second=>address('thumb/'+x.id+'/'+second):null,
      canCompat:!!x.compat,compatible:converted,duration:x.sourceDuration||x.duration||0,offset})
   }else controls.sync({offset,compatible:converted,duration:length(),media:media()})
   if(!player.open)player.showModal()
   controls.show()
   if(resume)video.play().catch(e=>{
    if(token===revision&&e.name==='NotAllowedError')controls.show()
   })
   else video.load()
   if(reset)probe(x,session)
  }
  function seek(seconds){
   if(!item||!Number.isFinite(seconds))return
   const total=length()
   const target=Math.max(0,Math.min(seconds,total?Math.max(0,total-.15):604799))
   if(!converted){
    if(ready&&positive(video.duration))video.currentTime=target
    else startedAt=target
    return
   }
   // Dentro del rango ya descargado el salto es inmediato. En otros casos
   // agrupamos las pulsaciones rápidas en una sola solicitud de conversión.
   const local=target-offset
   clearTimeout(seekTimer)
   for(let i=0;i<video.buffered.length;i++){
    if(ready&&local>=video.buffered.start(i)&&local<video.buffered.end(i)){
     const replay=video.ended
     desired=null
     video.currentTime=local
     controls.sync({offset,duration:total})
     if(replay)video.play().catch(()=>{})
     return
    }
   }
   if(desired===null)pausedSeek=video.paused&&!video.ended
   desired=Math.floor(target)
   controls.sync({offset:desired-video.currentTime,duration:total})
   seekTimer=setTimeout(()=>{if(item&&desired!==null)source(desired,!pausedSeek,false)},220)
  }
  function play(x,nextItem=null,fromStart=false){
   if(!x)return
   if(item)persist()
   clearTimeout(seekTimer)
   clearTimeout(networkTimer)
   item=x;following=nextItem;session++
   tracks=null;probing=!!x.compat;forceCompatible=false;lastAdapt=0
   audio='auto';subtitle=x.sub?'external':'off';quality='auto'
   const initial=format()
   converted=initial.convert;resolution=initial.height
   source(fromStart?0:x.at,true,true)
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
  async function sendToProfile(code){
   if(!item||!canSend?.())throw Error('Este perfil no permite enviar videos a la TV.')
   const ticket=session
   await request('family',{action:'cast',code,id:item.id,at:Math.max(0,Math.floor(position()))})
   if(ticket!==session||!player.open)return
   if(desired!==null)pausedSeek=true
   video.pause()
  }
  const controls=window.SxPlayer.create({
   player,video,onSeek:seek,onClose:()=>player.close(),onCompat:changeMode,onSelect:choose,onSend:sendToProfile,
   onNext:()=>{if(following)onReturn(following)}
  })
  video.addEventListener('loadedmetadata',()=>{
   if(!item)return
   if(!converted&&positive(video.duration)){
    item.sourceDuration=video.duration
    if(startedAt>0&&startedAt<video.duration)video.currentTime=startedAt
   }
   ready=true
   controls.sync({duration:length(),offset})
  })
  video.addEventListener('timeupdate',()=>{if(!video.paused&&Date.now()-lastSave>5000)persist()})
  video.addEventListener('seeked',()=>{if(video.paused&&ready)persist()})
  video.addEventListener('pause',()=>{if(!video.ended&&video.readyState>0)persist()})
  video.addEventListener('ended',()=>{persist(true);controls.show()})
  video.addEventListener('play',()=>{next.hidden=true})
  video.addEventListener('error',()=>{
   if(!item||!video.error)return
   if(item.compat&&!converted){changeMode(true);return}
   error.hidden=false
   controls.show()
  })
  player.addEventListener('close',()=>{
   clearTimeout(seekTimer);clearTimeout(slowTimer);clearTimeout(networkTimer)
   persist()
   session++;revision++
   item=following=desired=null
   ready=false
   video.pause()
   video.removeAttribute('src')
   video.replaceChildren()
   video.load()
   onReturn()
  })
  window.addEventListener('pagehide',()=>persist())
  document.addEventListener('visibilitychange',()=>{if(document.hidden)persist()})
  return {play,active:()=>!!item}
 }
}
