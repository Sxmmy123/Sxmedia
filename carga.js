'use strict'
// Un único lector para el MP4 fragmentado que ya produce la PC. El navegador
// sigue siendo dueño del índice, los rangos y la caché de los archivos originales.
window.SxCarga=(()=>{
 const MiB=1024*1024
 function limite(red,navigator){
  if(red?.saveData||['slow-2g','2g'].includes(red?.effectiveType))return 12
  if(red?.effectiveType==='3g'||navigator.deviceMemory<=2)return 22
  if(navigator.deviceMemory<=4||navigator.userAgentData?.mobile)return 36
  if(navigator.deviceMemory>=8&&red?.downlink>=8)return 90
  return 60
 }
 // Lee solo las cabeceras de ftyp y moov. Los perfiles de H.264 varían con
 // la resolución y las películas mudas no incluyen una entrada de audio.
 async function inicio(reader){
  const raw=new Uint8Array(256*1024),view=new DataView(raw.buffer)
  let used=0,p=0,extra
  async function fill(size){
   if(size>raw.length)throw Error('Cabecera MP4 demasiado grande')
   while(used<size){
    const chunk=await reader.read()
    if(chunk.done)throw Error('Falta la cabecera MP4')
    const n=Math.min(chunk.value.length,raw.length-used)
    raw.set(chunk.value.subarray(0,n),used)
    used+=n
    if(n<chunk.value.length)extra=chunk.value.subarray(n)
   }
  }
  for(;;){
   await fill(p+8)
   const n=view.getUint32(p),type=view.getUint32(p+4)
   if(n<8||p+n>raw.length)throw Error('MP4 incompatible')
   await fill(p+n)
   if(type===0x6d6f6f76){ // moov
    let codec='',audio=false
    for(let i=p+8;i<=p+n-8;i++){
     const tag=view.getUint32(i)
     if(tag===0x61766343&&raw[i+4]===1){ // avcC
      codec='avc1.'+Array.from(raw.subarray(i+5,i+8),b=>b.toString(16).padStart(2,'0')).join('')
     }else if(tag===0x6d703461)audio=true // mp4a
    }
    if(!codec)throw Error('Falta AVC')
    const mime='video/mp4; codecs="'+codec+(audio?',mp4a.40.2':'')+'"'
    return {mime,bytes:raw.subarray(0,used),extra}
   }
   p+=n
  }
 }
 function conectar(video,url,onFail){
  const Engine=window.MediaSource
  if(!Engine?.isTypeSupported||!window.ReadableStream||!window.AbortController||
     !Engine.isTypeSupported('video/mp4; codecs="avc1.4d401f,mp4a.40.2"'))return null
  const controller=new AbortController(),{signal}=controller
  const source=new Engine(),objectURL=URL.createObjectURL(source)
  let reader,buffer,timer,wake
  function stop(){
   if(signal.aborted)return
   controller.abort()
   clearTimeout(timer)
   wake?.()
   reader?.cancel().catch(()=>{})
   URL.revokeObjectURL(objectURL)
  }
  // No leer otra porción durante una pausa larga o con la reserva llena.
  // Despertar al instante si se salta dentro del fragmento ya disponible.
  function resume(){wake?.()}
  for(const event of ['play','seeking','ratechange','pause'])video.addEventListener(event,resume,{signal})
  function wait(){
   return new Promise(resolve=>{
    wake=()=>{clearTimeout(timer);wake=null;resolve()}
    timer=setTimeout(wake,650)
   })
  }
  function edit(fn){
   return new Promise((resolve,reject)=>{
    const finish=e=>{
     buffer.removeEventListener('updateend',finish)
     buffer.removeEventListener('error',finish)
     signal.removeEventListener('abort',finish)
     if(e.type==='updateend')resolve()
     else reject(e)
    }
    buffer.addEventListener('updateend',finish)
    buffer.addEventListener('error',finish)
    signal.addEventListener('abort',finish,{once:true})
    try{fn()}catch(e){finish(e)}
   })
  }
  async function append(bytes){
   try{await edit(()=>buffer.appendBuffer(bytes))}
   catch(e){
    if(signal.aborted||e.name!=='QuotaExceededError'||video.currentTime<6)throw e
    await edit(()=>buffer.remove(0,video.currentTime-5))
    if(!signal.aborted)await edit(()=>buffer.appendBuffer(bytes))
   }
  }
  async function stream(){
   const r=await fetch(url,{signal,cache:'no-store',credentials:'same-origin',redirect:'error'})
   if(!r.ok||!r.body||!r.headers.get('content-type')?.startsWith('video/mp4'))throw Error('No disponible')
   reader=r.body.getReader()
   const init=await inicio(reader)
   if(signal.aborted)return
   if(!Engine.isTypeSupported(init.mime))throw Error('Códec no compatible')
   buffer=source.addSourceBuffer(init.mime)
   await append(init.bytes)
   if(init.extra&&!signal.aborted)await append(init.extra)
   let trimAt=0,bytes=0
   const blocks=[]
   while(!signal.aborted){
    const t=video.currentTime,ranges=buffer.buffered
    // Un intervalo posterior a un hueco no ayuda a reproducir el actual,
    // aunque sí ocupa memoria y cuenta para el máximo de la reserva.
    const span=ranges.length?ranges.end(ranges.length-1)-t:0
    let ahead=0
    for(let i=0;i<ranges.length;i++){
     if(ranges.start(i)<=t+.1&&ranges.end(i)>t){ahead=ranges.end(i)-t;break}
    }
    const limit=limite(navigator.connection,navigator)
    const keep=Math.min(limit,24)
    if(t-trimAt>keep+8){
     trimAt=t-keep
     await edit(()=>buffer.remove(0,trimAt))
     continue
    }
    // El máximo de bytes es complementario al de tiempo para videos de
    // tasa alta. Al menos un fragmento debe completarse para poder pausar.
    while(blocks.length&&blocks[0].until<t){bytes-=blocks.shift().size}
    const cap=limit<=22?12:limit>60?48:32
    const goal=video.paused?6:limit
    if(ahead>=goal||span>=limit||span>=8&&bytes>=cap*MiB){
     await wait()
     continue
    }
    const {value,done}=await reader.read()
    if(signal.aborted)return
    if(done){
     if(!buffer.buffered.length)throw Error('Sin fotogramas')
     source.endOfStream()
     return
    }
    bytes+=value.byteLength
    await append(value)
    if(signal.aborted)return
    const after=buffer.buffered
    const until=Math.ceil(after.length?after.end(after.length-1):t)+1
    if(blocks.length&&blocks[blocks.length-1].until===until)blocks[blocks.length-1].size+=value.byteLength
    else blocks.push({until,size:value.byteLength})
   }
  }
  source.addEventListener('sourceopen',()=>stream().catch(()=>{
   if(!signal.aborted){stop();onFail()}
  }),{once:true,signal})
  video.src=objectURL
  return {stop}
 }
 return {conectar}
})()
