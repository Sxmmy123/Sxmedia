'use strict'
// La APK abre siempre este mismo visor. Solo se consulta la edición publicada,
// nunca se ejecuta el HTML de la comprobación ni se recibe una URL de destino.
window.SxAutoTV=function({ready,profile}){
 const release=Number(document.documentElement.dataset.sxRelease)
 if(!Number.isSafeInteger(release)||release<1)return null
 const bookmark='sx-tv-update'
 const idle=15000,interval=10*60*1000
 const $=s=>document.querySelector(s)
 let next=0,last=0,quiet=0,timer,checking=false,leaving=false
 const available=()=>!leaving&&!document.hidden&&navigator.onLine!==false
 const safe=()=>available()&&Date.now()>=quiet&&ready()&&
  !document.fullscreenElement&&!location.hash.startsWith('#tv=')&&
  !$('dialog[open],#house[aria-busy=true],#sx-tv-hub.linked,#sx-remote-nav.expanded,#searchbar:not([hidden])')&&
  !document.activeElement?.matches('input,textarea,select,[contenteditable=true]')

 function restore(current){
  try{
   const state=JSON.parse(sessionStorage.getItem(bookmark))
   sessionStorage.removeItem(bookmark)
   if(!state||state.release!==release||state.profile!==current||Math.abs(Date.now()-state.time)>120000)return false
   const rows=[...document.querySelectorAll('#rows .sx-row')]
   const row=rows.find(el=>el.dataset.row===state.row)
   const tile=[...(row||document).querySelectorAll('.sx-tile,.sx-folder,.sx-all')].find(el=>key(el)===state.id)
   tile?.focus({preventScroll:true})
   return true
  }catch{return false}
 }
 function key(el){
  const d=el?.dataset
  return d?.play||d?.series||d?.saga||d?.page||''
 }
 function apply(version){
  const url=new URL(location.href)
  // Un nodo de la CDN puede servir una copia anterior. Evita recargarla en bucle.
  if(Number(url.searchParams.get('sx-build'))>=version)return
  const current=profile(),tile=document.activeElement
  if(current){
   try{
    sessionStorage.setItem(bookmark,JSON.stringify({release:version,time:Date.now(),profile:current,
     row:tile?.closest('.sx-row')?.dataset.row,id:key(tile)}))
   }catch{return}
  }
  url.searchParams.set('sx-build',String(version))
  leaving=true
  location.replace(url.href)
 }
 function schedule(){
  clearTimeout(timer)
  if(!checking&&available())timer=setTimeout(check,Math.max(0,next-Date.now(),quiet-Date.now()))
 }
 async function check(){
  if(checking||!available())return
  if(!safe()){
   next=Date.now()+idle
   schedule()
   return
  }
  checking=true
  last=Date.now()
  const controller=new AbortController()
  const timeout=setTimeout(()=>controller.abort(),8000)
  try{
   const url=new URL(location.pathname,location.origin)
   url.searchParams.set('sx-check',String(last))
   const response=await fetch(url.href,{cache:'no-store',credentials:'omit',redirect:'error',signal:controller.signal})
   if(!response.ok||!/^text\/html\b/i.test(response.headers.get('Content-Type')||''))throw Error()
   const html=await response.text()
   const version=Number(html.match(/<html\b[^>]*\bdata-sx-release="(\d+)"/i)?.[1])
   if(!Number.isSafeInteger(version)||version<1||!/<\/html>\s*$/i.test(html))throw Error()
   next=Date.now()+interval
   if(version>release){
    // El mando, el reproductor o la conexión pueden haber cambiado durante la consulta.
    if(safe())apply(version)
    else next=Date.now()+idle
   }
  }catch{next=Date.now()+60000}
  finally{
   clearTimeout(timeout)
   checking=false
   schedule()
  }
 }
 function resume(){
  next=Math.min(next,last+30000)
  schedule()
 }
 function activity(){quiet=Date.now()+idle}
 for(const event of ['keydown','input','pointerdown','click','close'])document.addEventListener(event,activity,true)
 document.addEventListener('visibilitychange',resume)
 window.addEventListener('pageshow',resume)
 window.addEventListener('focus',resume)
 window.addEventListener('online',()=>{next=0;schedule()})
 window.addEventListener('offline',()=>clearTimeout(timer))
 schedule()
 return {restore}
}
