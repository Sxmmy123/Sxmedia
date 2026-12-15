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
async function credentials(event,id){
 const source=await self.clients.get(event.clientId||tabs.get(id)||'unknown')
 if(!owns(source))throw Error('Abre Sxmedia.')
 return await new Promise((resolve,reject)=>{
  const ports=new MessageChannel()
  const timer=setTimeout(()=>{ports.port1.close();reject(Error('Vuelve a iniciar sesión.'))},5000)
  ports.port1.onmessage=({data})=>{
   clearTimeout(timer);ports.port1.close()
   if(data?.id===id)resolve(data)
   else reject(Error('Sin sesión'))
  }
  source.postMessage({type:'sx-keys',id},[ports.port2])
 })
}
async function movie(e,id,file){
 try{
  const s=await credentials(e,id)
  const req=e.request
  return await SxCanal.request(s,file,null,req.headers.get('range'),req.method==='HEAD',req.signal)
 }catch{return new Response(null,{status:503,headers:{'Cache-Control':'no-store'}})}
}
self.addEventListener('fetch',event=>{
 const req=event.request
 if(!req.url.startsWith(root))return
 const rel=req.url.slice(root.length)
 if(rel.startsWith('media/')){
  const m=/^media\/([a-f0-9]{40})\/((?:video|cover|backdrop|duration)\/[0-9a-f]{24}|(?:compatible|sub)\/[0-9a-f]{24}(?:\/(?:0|[1-9]\d{0,5}))?)$/.exec(rel)
  event.respondWith(m&&['GET','HEAD'].includes(req.method)?movie(event,m[1],m[2]):new Response(null,{status:404}))
  return
 }
})
