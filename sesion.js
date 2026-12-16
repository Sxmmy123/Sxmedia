'use strict'
// El acceso se vincula a este navegador. La clave privada no se exporta y
// cada conexión necesita una firma distinta. localStorage solo señala qué
// registro de IndexedDB está activo y avisa del cierre a las otras pestañas.
window.SxDevice=(()=>{
 const slot='sxmedia.viewer.device.v1'
 const encode=buffer=>btoa(String.fromCharCode(...new Uint8Array(buffer)))
 function current(){
  try{
   const ref=localStorage.getItem(slot)
   return /^device-[a-f0-9]{40}$/.test(ref)?ref:null
  }catch{return null}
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
 async function forget(ref){
  if(!ref)return
  try{if(current()===ref)localStorage.removeItem(slot)}catch{}
  await database(store=>store.delete(ref)).catch(()=>{})
 }
 async function read(ref,pin){
  if(!ref||ref!==current())return null
  const device=await database(store=>store.get(ref))
  if(!device||device.pin!==pin||!device.key||device.key.extractable||!device.publicKey)return null
  return device
 }
 async function proof(device,action,channel){
  const input=new TextEncoder().encode(['sxmedia-device-v1',action,channel.id].join('|'))
  const signature=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},device.key,input)
  return {publicKey:device.publicKey,signature:encode(signature)}
 }
 async function save(channel,pin,send){
  const ref='device-'+Array.from(crypto.getRandomValues(new Uint8Array(20)),v=>v.toString(16).padStart(2,'0')).join('')
  try{
   const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify'])
   const publicKey=encode(await crypto.subtle.exportKey('raw',pair.publicKey))
   const device={pin,publicKey,key:pair.privateKey}
   await database(store=>store.put(device,ref))
   const ua=navigator.userAgent||''
   const browser=/Edg/.test(ua)?'Edge':/Firefox|FxiOS/.test(ua)?'Firefox':/Chrome|CriOS/.test(ua)?'Chrome':/Safari/.test(ua)?'Safari':'Navegador'
   const os=['Windows','Android','iPhone','iPad','Mac','Linux'].find(s=>ua.includes(s))||''
   const saved=await send(channel,'remember',{...await proof(device,'remember',channel),label:{browser,os}})
   if(!saved.ok)throw Error()
   localStorage.setItem(slot,ref)
   return ref
  }catch{
   await forget(ref)
   return null
  }
 }
 return {slot,current,save,read,proof,forget}
})()
