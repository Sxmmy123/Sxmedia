'use strict'
const version='sxmedia-public-v1'
const root=self.registration.scope
const files=['./','./index.html','./estilo.css','./sala.js','./manifest.webmanifest','./logo.svg','./icon-192.png','./icon-512.png','./maskable-512.png','./apple-touch-icon.png',...['Orbita','Bosque','Marea','Eclipse'].map(x=>'./cortos/'+x+'.jpg')]
const allowed=new Set(files.map(f=>new URL(f,root).href))
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(version)
  await cache.addAll([...allowed].map(url=>new Request(url,{cache:'reload',credentials:'omit'})))
  await self.skipWaiting()
 })())
})
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  const old=(await caches.keys()).filter(k=>k.startsWith('sxmedia-public-')&&k!==version)
  await Promise.all(old.map(k=>caches.delete(k)))
  await self.clients.claim()
 })())
})
self.addEventListener('fetch',event=>{
 const req=event.request
 if(req.method!=='GET'||!allowed.has(req.url)||req.headers.has('range'))return
 event.respondWith((async()=>{
  const cache=await caches.open(version)
  try{
   const response=await fetch(req)
   if(response.status===200&&!response.redirected)await cache.put(req,response.clone())
   return response
  }catch{
   return (await cache.match(req))||Response.error()
  }
 })())
})
