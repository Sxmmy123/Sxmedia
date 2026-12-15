'use strict'
const find=id=>document.getElementById(id)
const movies=[
 {id:'Orbita',title:'Órbita',genre:'Ciencia ficción',text:'En un mundo lejano, un viajero solitario espera el amanecer desde la cima de una montaña.'},
 {id:'Bosque',title:'Vuelo al sur',genre:'Naturaleza',text:'Una bandada sobrevuela el bosque mientras los últimos rayos de sol encienden las cumbres.'},
 {id:'Marea',title:'Marea polar',genre:'Naturaleza',text:'Las luces de la aurora bailan sobre un lago entre las montañas del norte.'},
 {id:'Eclipse',title:'Anillos',genre:'Ciencia ficción',text:'En el silencio de un valle violeta, los anillos de un planeta lejano se iluminan en el horizonte.'}
]
const shelf='sxmedia.pages.favoritos.1'
const icon=name=>'<svg aria-hidden="true"><use href="#'+name+'"/></svg>'
const player=find('player'),screenVideo=find('screen'),info=find('info')
let featured=0,playing=0,favoritesOnly=false,noticeTimer,installPrompt
const playNext=()=>play(playing+1)
const controls=window.SxPlayer?.create({player,video:screenVideo,onNext:playNext})
if(controls){
 const advance=player.querySelector('[data-sx="next"]')
 advance.title='Siguiente corto'
 advance.setAttribute('aria-label',advance.title)
}else{
 for(const b of player.querySelectorAll('.back'))b.onclick=()=>player.close()
 find('next').onclick=playNext
}
let favorites=new Set()
try{
 const saved=JSON.parse(localStorage.getItem(shelf))
 if(Array.isArray(saved))favorites=new Set(saved.filter(id=>movies.some(m=>m.id===id)))
}catch{}
function notice(message){
 const n=find('notice')
 n.hidden=false;n.textContent=message
 clearTimeout(noticeTimer)
 noticeTimer=setTimeout(()=>n.hidden=true,2700)
}
function feature(index){
 featured=(index+movies.length)%movies.length
 const m=movies[featured],saved=favorites.has(m.id)
 find('cover').src='./cortos/'+m.id+'.jpg'
 find('title').textContent=m.title
 find('title').classList.toggle('long',m.title.length>8)
 find('description').textContent=m.text
 find('genre').textContent=m.genre
 find('favorite').innerHTML=icon(saved?'check':'plus')+'Mi lista'
 find('favorite').setAttribute('aria-pressed',String(saved))
 find('favorite').setAttribute('aria-label',(saved?'Quitar de mi lista, ':'Añadir a mi lista, ')+m.title)
 find('position').textContent=String(featured+1).padStart(2,'0')+' / 04'
}
function showLibrary(){
 find('home').setAttribute('aria-pressed',String(!favoritesOnly))
 find('saved').setAttribute('aria-pressed',String(favoritesOnly))
 find('section-name').textContent=favoritesOnly?'Mi lista':'Cortos de muestra'
 const grid=find('grid')
 grid.replaceChildren()
 movies.forEach((m,i)=>{
  const saved=favorites.has(m.id)
  if(favoritesOnly&&!saved)return
  const item=document.createElement('article')
  const tile=document.createElement('button')
  tile.className='tile'
  tile.setAttribute('aria-label','Reproducir '+m.title+', '+m.genre+', 12 segundos')
  tile.innerHTML='<span class="poster"><img src="./cortos/'+m.id+'.jpg" alt=""><span class="round">'+icon('play')+'</span><span class="time">0:12</span></span><strong>'+m.title+'</strong><small>'+m.genre+'</small>'
  tile.onclick=()=>play(i)
  const mark=document.createElement('button')
  mark.className='mark round'
  mark.id='save-'+m.id
  mark.setAttribute('aria-label',(saved?'Quitar de mi lista, ':'Añadir a mi lista, ')+m.title)
  mark.setAttribute('aria-pressed',String(saved))
  mark.innerHTML=icon(saved?'check':'plus')
  mark.onclick=()=>{
   toggle(i)
   const button=find('save-'+m.id)||grid.querySelector('button')||find('browse')
   button.focus({preventScroll:true})
  }
  item.append(tile,mark)
  grid.append(item)
 })
 const n=grid.children.length
 find('count').textContent=n===1?'1 título':n+' títulos'
 find('empty').hidden=n!==0
}
function toggle(i){
 const m=movies[i]
 if(favorites.has(m.id))favorites.delete(m.id)
 else favorites.add(m.id)
 let text=m.title+(favorites.has(m.id)?' se añadió a tu lista.':' se quitó de tu lista.')
 try{localStorage.setItem(shelf,JSON.stringify([...favorites]))}catch{text='Tu lista solo se conservará durante esta visita.'}
 notice(text);feature(featured);showLibrary()
}
function choosePage(saved){
 favoritesOnly=saved;showLibrary()
 if(saved)document.querySelector('.collection').scrollIntoView({block:'start'})
 else window.scrollTo(0,0)
}
function play(i,autoplay=true){
 playing=(i+movies.length)%movies.length
 const m=movies[playing]
 find('now').textContent=m.title
 find('playerror').hidden=find('next').hidden=true
 screenVideo.poster='./cortos/'+m.id+'.jpg'
 screenVideo.src='./cortos/'+m.id+'.mp4'
 controls?.reset({title:m.title,duration:12,hasNext:true})
 if(!player.open)player.showModal()
 if(location.hash.startsWith('#ver/'))history.replaceState(null,'','#ver/'+m.id)
 if(autoplay)screenVideo.play().catch(()=>{})
}
screenVideo.onended=()=>{find('next').hidden=false}
screenVideo.onplay=()=>{find('next').hidden=true}
screenVideo.onerror=()=>{
 if(player.open&&screenVideo.hasAttribute('src')){
  find('playerror').hidden=false
  controls?.show()
 }
}
player.onclose=()=>{
 screenVideo.pause();screenVideo.removeAttribute('src');screenVideo.load()
 if(location.hash.startsWith('#ver/'))history.replaceState(null,'',location.pathname+location.search)
}
for(const b of document.querySelectorAll('[data-dismiss]'))b.onclick=()=>b.closest('dialog').close()
for(const el of [player,info])el.addEventListener('click',e=>{
 if(e.target!==el)return
 const r=el.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)el.close()
})
function explain(title,body){
 find('infoTitle').textContent=title
 find('infoText').textContent=body
 find('shareAddress').hidden=true
 find('goPrivate').hidden=true
 find('goPrivate').removeAttribute('href')
 if(!info.open)info.showModal()
}
function openPrivate(){location.assign('./')}
async function share(movie){
 const url=new URL('./muestras.html',location.href)
 if(movie)url.hash='ver/'+movie.id
 const title=movie?movie.title+' · Sxmedia':'Sxmedia'
 if(navigator.share){
  try{await navigator.share({title,url:url.href});return}catch(e){if(e.name==='AbortError')return}
 }
 try{
  await navigator.clipboard.writeText(url.href)
  if(!player.open){notice('Enlace copiado.');return}
  const b=find('copyMovie')
  b.textContent='Enlace copiado'
  setTimeout(()=>b.innerHTML=icon('share')+'Compartir',2000)
 }catch{
  explain('Compartir','Copia este enlace para compartirlo.')
  const field=find('shareAddress')
  field.hidden=false;field.value=url.href;field.select()
 }
}
find('copy').onclick=()=>share()
find('copyMovie').onclick=()=>share(movies[playing])
find('home').onclick=()=>choosePage(false)
find('browse').onclick=()=>choosePage(false)
find('saved').onclick=()=>choosePage(true)
find('previous').onclick=()=>feature(featured-1)
find('nextFeature').onclick=()=>feature(featured+1)
find('watch').onclick=()=>play(featured)
find('favorite').onclick=()=>toggle(featured)
find('private').onclick=openPrivate
const install=find('install')
install.hidden=window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true
addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event})
addEventListener('appinstalled',()=>{install.hidden=true;installPrompt=null})
install.onclick=async()=>{
 if(installPrompt){
  const e=installPrompt;installPrompt=null
  try{await e.prompt();return}catch{}
 }
 const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
 explain('Instalar Sxmedia',ios?'En Safari, pulsa Compartir y elige «Agregar a inicio».':'En Chrome o Edge abre el menú del navegador y busca «Instalar Sxmedia», «Instalar aplicación» o «Añadir a la pantalla de inicio».')
}
function readFilmLink(){
 const i=movies.findIndex(m=>location.hash==='#ver/'+m.id)
 if(i!==-1){feature(i);play(i,false)}
}
feature(0);showLibrary();readFilmLink()
addEventListener('hashchange',readFilmLink)
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{})
