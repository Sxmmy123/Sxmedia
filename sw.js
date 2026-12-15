'use strict'
importScripts('./conexion.js')
const version='sxmedia-public-v3'
const root=self.registration.scope
const files=['./','./index.html','./visor.css','./visor.js','./conexion.js','./muestras.html','./estilo.css','./sala.js','./manifest.webmanifest','./logo.svg','./icon-192.png','./icon-512.png','./maskable-512.png','./apple-touch-icon.png',...['Orbita','Bosque','Marea','Eclipse'].map(x=>'./cortos/'+x+'.jpg')]
const allowed=new Set(files.map(f=>new URL(f,root).href))
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(version)
 await Promise.allSettled([...allowed].map(url=>cache.add(new Request(url,{cache:'reload',credentials:'omit'}))))
 await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('sxmedia-public-')&&key!==version)await caches.delete(key)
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
  const m=/^media\/([a-f0-9]{40})\/((?:video|compatible|sub|cover)\/[0-9a-f]{24})$/.exec(rel)
  event.respondWith(m&&['GET','HEAD'].includes(req.method)?movie(event,m[1],m[2]):new Response(null,{status:404}))
  return
 }
 if(req.method!=='GET'||!allowed.has(req.url)||req.headers.has('range'))return
 event.respondWith((async()=>{
  const cache=await caches.open(version)
  try{
   const response=await fetch(req)
   if(response.status===200&&!response.redirected)await cache.put(req,response.clone())
   return response
  }catch{return (await cache.match(req))||Response.error()}
 })())
})
