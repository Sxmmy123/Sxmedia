'use strict'
globalThis.SxCanal=(()=>{
 const utf=new TextEncoder(),decode=new TextDecoder(),subtle=crypto.subtle
 const asBytes=b64=>Uint8Array.from(atob(b64),c=>c.charCodeAt(0))
 const asBase64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes)))
 const hex=bytes=>Array.from(bytes,v=>v.toString(16).padStart(2,'0')).join('')
 const random=n=>crypto.getRandomValues(new Uint8Array(n))
 const error='La conexión con la PC se interrumpió. Vuelve a iniciar sesión.'
 async function post(site,path,body,signal){
  const result=await fetch(site+'/sx/'+path,{method:'POST',mode:'cors',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal,
    headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify(body)})
  if(!result.ok){
   await result.body?.cancel()
   throw Object.assign(new Error(error),{status:result.status})
  }
  return result
 }
 async function open(site,pin){
  const pair=await subtle.generateKey({name:'ECDH',namedCurve:'P-256'},false,['deriveBits'])
  const client=asBase64(await subtle.exportKey('raw',pair.publicKey)),challenge=hex(random(24))
  const reply=await post(site,'hello',{challenge,client},AbortSignal.timeout(12000))
  const {id,server,signature}=await reply.json()
  const verify=await subtle.importKey('spki',asBytes(pin),{name:'ECDSA',namedCurve:'P-256'},false,['verify'])
  const salt=utf.encode(['sxmedia-v1',id,challenge,client,server].join('|'))
  if(!/^[0-9a-f]{40}$/.test(id)||!await subtle.verify({name:'ECDSA',hash:'SHA-256'},verify,asBytes(signature),salt))throw Error('No se pudo verificar la identidad del servidor.')
  const remote=await subtle.importKey('raw',asBytes(server),{name:'ECDH',namedCurve:'P-256'},false,[])
  const secret=await subtle.deriveBits({name:'ECDH',public:remote},pair.privateKey,256)
  const master=await subtle.importKey('raw',secret,'HKDF',false,['deriveKey'])
  const key=(name,usage)=>subtle.deriveKey({name:'HKDF',salt,hash:'SHA-256',info:utf.encode(name)},master,{name:'AES-GCM',length:256},false,[usage])
  return {site,id,from:await key('request','encrypt'),to:await key('response','decrypt')}
 }
 async function request(s,path,body,range,head,signal){
  try{return await receive(s,path,body,range,head,signal)}
  catch(e){
   if(signal?.aborted||e.name!=='TypeError'||!(/^(?:video|cover|sub)\//.test(path)||path==='library'))throw e
   return receive(s,path,body,range,head,signal)
  }
 }
 async function receive(s,path,body,range,head,signal){
  const iv=random(12),nonce=hex(iv),op=s.id+':'+nonce
  const plain=utf.encode(JSON.stringify({path,body,range,head,gzip:path==='library'&&typeof DecompressionStream==='function'}))
  const msg=asBase64(await subtle.encrypt({name:'AES-GCM',iv,additionalData:utf.encode(op)},s.from,plain))
  const reply=await post(s.site,'play',{id:s.id,nonce,msg},signal)
  if(!reply.headers.get('Content-Type')?.includes('application/octet-stream')){await reply.body?.cancel();throw Error(error)}
  const input=reply.body.getReader()
  let available=new Uint8Array(),seq=0
  async function take(n){
   const buf=new Uint8Array(n)
   let index=0
   while(index<n){
    if(!available.length){
     const {value,done}=await input.read()
     if(done)throw Error(error)
     available=value
    }
    const k=Math.min(n-index,available.length)
    buf.set(available.subarray(0,k),index)
    available=available.subarray(k);index+=k
   }
   return buf
  }
  async function packet(){
   const size=new DataView((await take(4)).buffer).getUint32(0)
   if(size<28||size>12582912)throw Error(error)
   const arr=await take(size)
   return new Uint8Array(await subtle.decrypt({name:'AES-GCM',iv:arr.subarray(0,12),additionalData:utf.encode(op+':'+seq++)},s.to,arr.subarray(12)))
  }
  try{
   const meta=JSON.parse(decode.decode(await packet()))
   const headers=new Headers(meta.headers)
   headers.set('Cache-Control','private, no-store')
   headers.set('X-Content-Type-Options','nosniff')
   if(head){await input.cancel();return new Response(null,{status:meta.status,headers})}
   const stream=new ReadableStream({
    async pull(ctrl){
     try{
      const b=await packet()
      if(b.length)ctrl.enqueue(b)
      else{ctrl.close();await input.cancel()}
     }catch(e){ctrl.error(e);await input.cancel().catch(()=>{})}
    },
    cancel(){return input.cancel()}
   })
   const compressed=headers.get('X-Sx-Compression')==='gzip'&&path==='library'
   headers.delete('X-Sx-Compression')
   const decoded=compressed?stream.pipeThrough(new DecompressionStream('gzip')):stream
   return new Response(decoded,{status:meta.status,headers})
  }catch(e){await input.cancel().catch(()=>{});throw e}
 }
 return {open,request}
})()
