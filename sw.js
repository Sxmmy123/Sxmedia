'use strict'
importScripts('./conexion.js?v=5')
const root=self.registration.scope
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith('sxmedia-public-'))await caches.delete(k)
 await self.clients.claim()
})()))
const tabs=new Map()
function owns(c){return !!c&&[root,root+'index.html'].includes(c.url.split(/[?#]/)[0])}
self.addEventListener('message',event=>{
 if(!owns(event.source))return
 if(event.data?.type==='sx-ready')event.ports[0]?.postMessage(true)
 if(event.data?.type==='sx-attach'){
  tabs.set(event.data.channel,event.source.id)
  if(tabs.size>40)tabs.delete(tabs.keys().next().value)
  event.ports[0]?.postMessage(true)
 }
})
async function credentials(event,id,expired){
 const source=await self.clients.get(event.clientId||tabs.get(id)||'unknown')
 if(!owns(source))throw Error('Abre Sxmedia.')
 return await new Promise((resolve,reject)=>{
  const ports=new MessageChannel()
  const timer=setTimeout(()=>{ports.port1.close();reject(Error('Vuelve a iniciar sesión.'))},expired?55000:5000)
  ports.port1.onmessage=({data})=>{
   clearTimeout(timer);ports.port1.close()
   if(data?.id===id)resolve(data.renewed||data)
   else reject(Error('Sin sesión'))
  }
  source.postMessage({type:'sx-keys',id,expired},[ports.port2])
 })
}
// Para un original, el navegador sigue decidiendo el Range exacto. Adelanta
// el descifrado solo en la misma respuesta. La cola se cancela con el lector
// al cambiar de posición, sin guardar datos en disco ni entre peticiones.
function ahead(response,file,req){
 const net=self.navigator?.connection
 if(req.method!=='GET'||!file.startsWith('video/')||!response.ok||!response.body||
    typeof TransformStream==='undefined'||net?.saveData||['slow-2g','2g'].includes(net?.effectiveType))return response
 const highWaterMark=(net?.effectiveType==='3g'?512:2048)*1024
 const queue=new TransformStream({},undefined,{highWaterMark,size:bytes=>bytes.byteLength})
 return new Response(response.body.pipeThrough(queue,{signal:req.signal}),{
  status:response.status,statusText:response.statusText,headers:response.headers
 })
}
async function movie(e,id,file){
 try{
  const s=await credentials(e,id)
  const req=e.request
  const load=channel=>SxCanal.request(channel,file,null,req.headers.get('range'),req.method==='HEAD',req.signal)
  try{
   const response=await load(s)
   if(response.status!==401)return ahead(response,file,req)
   await response.body?.cancel()
  }catch(error){if(error.status!==401)throw error}
  if(req.signal?.aborted)throw Error()
  return ahead(await load(await credentials(e,id,s.id)),file,req)
 }catch{return new Response(null,{status:503,headers:{'Cache-Control':'no-store'}})}
}
self.addEventListener('fetch',event=>{
 const req=event.request
 if(!req.url.startsWith(root))return
 const rel=req.url.slice(root.length)
 if(rel.startsWith('media/')){
  const m=/^media\/([a-f0-9]{40})\/((?:preview|poster|tracks)\/[a-f0-9]{24}|thumb\/[a-f0-9]{24}\/(?:0|[1-9]\d{0,5})|embedded\/[a-f0-9]{24}\/(?:[0-9]|[1-5]\d|6[0-3])\/(?:0|[1-9]\d{0,5})|compatible\/[a-f0-9]{24}\/(?:0|[1-9]\d{0,5})\/(?:auto|480|720|1080)\/(?:auto|[0-9]|[1-5]\d|6[0-3])|scene\/[a-f0-9]{24}\/[12]|(?:video|cover|backdrop|duration)\/[0-9a-f]{24}|(?:compatible|sub)\/[0-9a-f]{24}(?:\/(?:0|[1-9]\d{0,5}))?)$/.exec(rel)
  event.respondWith(m&&['GET','HEAD'].includes(req.method)?movie(event,m[1],m[2]):new Response(null,{status:404}))
  return
 }
})
