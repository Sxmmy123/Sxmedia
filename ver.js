'use strict'
// El reloj del reproductor siempre representa la película completa, incluso
// cuando FFmpeg entrega un fragmento que comienza en el segundo solicitado.
window.SxWatch={
 create({address,request,notice,viewer,onReturn}){
  const player=document.querySelector('#player'),video=player.querySelector('video')
  const error=player.querySelector('#playerror'),next=player.querySelector('#next')
  let item,following,converted=false,offset=0,ready=false,startedAt=0
  let lastSave=0,revision=0,seekTimer,desired=null,pausedSeek=false
  let saving=false,waiting=null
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
  async function probe(x){
   if(!converted||x.sourceDuration)return
   try{
    const data=await request('duration/'+x.id)
    if(positive(data.duration)){
     x.sourceDuration=data.duration
     if(x===item&&converted)controls.sync({duration:data.duration,offset})
    }
   }catch{
    if(x===item&&converted&&!length())notice('No se pudo leer la duración. Puedes avanzar con los botones de 10 segundos.')
   }
  }
  function source(at,resume,reset){
   const x=item,token=++revision
   ready=false
   desired=null
   lastSave=Date.now()
   startedAt=Math.max(0,at||0)
   if(converted)startedAt=Math.floor(startedAt)
   offset=converted?startedAt:0
   const suffix=offset?'/'+offset:''
   const rate=video.playbackRate
   const captions=reset?true:video.textTracks[0]?.mode!=='disabled'
   video.replaceChildren()
   error.hidden=next.hidden=true
   video.src=address((converted?'compatible/':'video/')+x.id+suffix)
   if(x.sub){
    const track=document.createElement('track')
    Object.assign(track,{kind:'subtitles',label:'Español',srclang:'es',src:address('sub/'+x.id+suffix),default:captions})
    video.append(track)
   }
   video.playbackRate=rate
   if(reset){
    controls.reset({title:x.series?x.series+' · '+x.title:x.title,hasNext:!!following,hasSub:!!x.sub,
      canCompat:!!x.compat,compatible:converted,duration:x.sourceDuration||x.duration||0,offset})
   }else controls.sync({offset,duration:length()})
   if(!player.open)player.showModal()
   controls.show()
   if(resume)video.play().catch(e=>{
    if(token===revision&&e.name==='NotAllowedError')controls.show()
   })
   else video.load()
   if(reset)probe(x)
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
   item=x;following=nextItem
   converted=!!(x.compat&&['MKV','AVI'].includes(x.ext))
   source(fromStart?0:x.at,true,true)
  }
  function changeMode(){
   if(!item?.compat)return
   clearTimeout(seekTimer)
   const at=position()
   converted=!converted
   source(at,true,true)
  }
  const controls=window.SxPlayer.create({
   player,video,onSeek:seek,onClose:()=>player.close(),onCompat:changeMode,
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
  video.addEventListener('ended',()=>{persist(true);next.hidden=!following;controls.show()})
  video.addEventListener('play',()=>{next.hidden=true})
  video.addEventListener('error',()=>{
   if(!item||!video.error)return
   if(item.compat&&!converted){changeMode();return}
   error.hidden=false
   controls.show()
  })
  player.addEventListener('close',()=>{
   clearTimeout(seekTimer)
   persist()
   revision++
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
