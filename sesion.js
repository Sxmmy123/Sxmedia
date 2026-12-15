'use strict'
// La pestaña conserva el identificador del canal y un índice aleatorio.
// IndexedDB permite guardar sus CryptoKey sin exportarlas, sin identificación
// del canal y sin la contraseña. Solo el servidor decide si siguen vigentes.
window.SxTab=(()=>{
 const slot='sxmedia.viewer.tab.v1'
 function current(){
  try{
   const value=sessionStorage.getItem(slot)
   if(/^[a-f0-9]{40}:[a-f0-9]{40}$/.test(value)){
    const [id,index]=value.split(':')
    return {id,index}
   }
  }catch{}
  return null
 }
 function database(action){
  return new Promise((resolve,reject)=>{
   let finished=false,db
   function finish(error,value){
    if(finished)return
    finished=true
    clearTimeout(timeout)
    db?.close()
    if(error)reject(error)
    else resolve(value)
   }
   const timeout=setTimeout(()=>finish(Error('Acceso al almacenamiento bloqueado')),3000)
   let open
   try{open=indexedDB.open('sxmedia.viewer.v1',1)}catch(e){return finish(e)}
   open.onupgradeneeded=()=>open.result.createObjectStore('keys').createIndex('expiry','until')
   open.onerror=()=>finish(open.error)
   open.onblocked=()=>finish(Error('Almacenamiento no disponible'))
   open.onsuccess=()=>{
    db=open.result
    if(finished){db.close();return}
    try{
     const tx=db.transaction('keys','readwrite')
     tx.onabort=()=>finish(tx.error||Error('Operación cancelada'))
     const store=tx.objectStore('keys')
     const expired=store.index('expiry').openKeyCursor(IDBKeyRange.upperBound(Date.now()))
     expired.onsuccess=()=>{
      const cursor=expired.result
      if(cursor){store.delete(cursor.primaryKey);cursor.continue()}
     }
     const request=action(store)
     tx.oncomplete=()=>finish(null,request.result)
    }catch(e){finish(e)}
   }
  })
 }
 function forget(){
  const ref=current()
  try{sessionStorage.removeItem(slot)}catch{}
  if(ref)return database(store=>store.delete(ref.index)).catch(()=>{})
 }
 async function save(channel,pin){
  try{
   const {id,from,to}=channel
   const index=Array.from(crypto.getRandomValues(new Uint8Array(20)),v=>v.toString(16).padStart(2,'0')).join('')
   const until=Date.now()+12*3600000
   await database(store=>store.put({pin,from,to,until},index))
   sessionStorage.setItem(slot,id+':'+index)
   return true
  }catch{return false}
 }
 async function read(pin){
  const ref=current()
  if(!ref)return null
  const pair=await database(store=>store.get(ref.index))
  if(!pair||pair.pin!==pin||pair.until<=Date.now()||!pair.from||!pair.to)return null
  return {id:ref.id,from:pair.from,to:pair.to}
 }
 return {current,save,read,forget}
})()
