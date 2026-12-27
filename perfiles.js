'use strict'
window.SxFamily=(()=>{
 const palette=['#b71532','#1275b9','#d75012','#00826e','#8051c3','#313657','#ca4070','#867136']
 const names=['Cereza','Océano','Mandarina','Bosque','Violeta','Noche','Fresa','Miel']
 const tvIcon='<svg viewBox="0 0 24 24" width="23" height="23" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M3 9V5a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6M3 12a8 8 0 0 1 8 8m-8-4a4 4 0 0 1 4 4m-4 0h.1"/></svg>'
 const faces=[
 '<path d="M18 27 27 30M46 30l9-3M21 44q15 17 30 0"/>',
 '<path d="M17 33q6-11 12 0m14 0q6-11 12 0M21 43q15 24 30 0Z" fill="#fff"/>',
 '<path d="M14 23 27 11l6 12m7 0 6-12 13 12M31 42h10l-5 6z" fill="#fff"/><path d="M13 43h9m-8 8 9-3m36-5h-9m8 8-9-3"/>',
 '<path d="M13 26h46M14 27q2 19 18 7v-7m8 0v7q16 12 18-7Z" fill="#111829"/><path d="M27 47q11 8 19-1"/>',
 '<path d="M31 13 36 6l5 7-5 7zM16 34l6-8 6 8-6 8zm28 0 6-8 6 8-6 8z" fill="#ffd896"/><path d="M29 50q7 6 14 0"/>',
 '<rect x="11" y="20" width="50" height="32" rx="10"/><path d="M36 20v-7m-7 31h14"/><circle cx="36" cy="11" r="2"/>',
 '<path d="M18 30q5-7 12 0M27 46q11 12 20-1"/><path d="M12 40h7m34 0h7" stroke="#ffd1d1" stroke-width="5"/>',
 '<path d="m16 21-3-10 12 7 11-10 11 10 12-7-3 10z" fill="#ffcd4b"/><path d="M25 44q11 11 22 0"/>'
 ]
 function avatar(p){
  const i=Number.isInteger(p.avatar)&&palette[p.avatar]?p.avatar:Math.abs(p.id||0)%8
  const eyes=[0,2,5,6,7].includes(i)?(i===6?'':'<circle cx="23" cy="34" r="3.7" fill="white"/>')+'<circle cx="49" cy="34" r="3.7" fill="white"/>':''
  return '<span class="who-face" style="--face:'+palette[i]+'"><svg viewBox="0 0 72 72" fill="none" aria-hidden="true" stroke="white" stroke-width="2.7" stroke-linejoin="round" stroke-linecap="round">'+eyes+faces[i]+'</svg></span>'
 }
 function init({request,user,replace,exit,esc,install,icon,remote,receive}){
  const panel=document.createElement('dialog')
  panel.id='house';panel.setAttribute('aria-labelledby','who-title')
  document.body.append(panel)
  const $=s=>panel.querySelector(s)
  const call=(action,value={})=>request('family',{action,...value})
  const art=p=>avatar(p)+'<b>'+esc(p.name)+'</b>'+(p.kids?'<small>Infantil</small>':'')
  let pending=false,model
  const lock=async action=>{
   if(pending)return
   pending=true
   panel.setAttribute('aria-busy','true')
   try{await action()}
   catch(e){if($('.who-error'))$('.who-error').textContent=e.message}
   finally{pending=false;panel.removeAttribute('aria-busy')}
  }
  const render=(title,html)=>{
   panel.classList.remove('who-tv','who-tv-qr')
   panel.innerHTML='<section><button type="button" class="who-close" aria-label="Volver al catálogo">'+icon('close')+'</button><h2 id="who-title">'+title+'</h2>'+html+'<p class="who-error" role="alert"></p></section>'
   $('.who-close').onclick=()=>panel.close()
   if(!panel.open)panel.showModal()
   panel.scrollTop=0
  }
  function chooser(edit=false){
   const kid=user().kids,people=model.profiles
   const cards=people.map((p,i)=>'<button class="who-person" data-p="'+i+'" '+(model.current===p.id?'aria-current="true"':'')+'>'+art(p)+(edit?'<em>Editar</em>':'')+'</button>').join('')
   render(kid?'Modo infantil':'¿Quién está viendo?',
    '<div class="who-grid">'+cards+(!kid&&people.length<6?'<button class="who-person" id="who-add"><span class="who-face who-plus">'+icon('plus')+'</span><b>Añadir perfil</b></button>':'')+'</div>'+
    (kid?'<p>Solo puedes ver los videos que el administrador marcó como aptos. Para cambiar de cuenta, cierra sesión.</p>':'')+
    '<div class="who-controls"><button id="who-receive">'+tvIcon+'Recibir en TV</button>'+
    (!kid?'<button id="who-edit">'+(edit?'Listo':'Editar perfiles')+'</button>'+(remote?'<button id="who-devices">Dispositivos</button>':''):'')+
    '<button class="install" data-install hidden>Instalar</button><button id="who-out">Cerrar sesión</button></div>'+
    (!kid?'<p class="who-note">Cada perfil tiene su propia lista, sus recomendaciones y su progreso.</p>':''))
   install()
   if($('#who-edit'))$('#who-edit').onclick=()=>chooser(!edit)
   if($('#who-add'))$('#who-add').onclick=()=>editor()
   if($('#who-devices'))$('#who-devices').onclick=devices
   $('#who-out').onclick=()=>lock(exit)
   $('#who-receive').onclick=receiveTV
   for(const b of panel.querySelectorAll('[data-p]')){
    const person=people[+b.dataset.p]
    b.onclick=()=>{
     if(edit)return editor(person)
     if(model.current===person.id)return panel.close()
     if(person.kids&&!confirm('Para salir del modo infantil tendrás que volver a iniciar sesión. ¿Entrar en este perfil?'))return
     lock(async()=>{
      const result=await call('select',{id:person.id})
      try{localStorage.setItem('sx-profile-change',String(Date.now()))}catch{}
      await replace(result)
      panel.close()
     })
    }
   }
   panel.querySelector('[aria-current=true]')?.focus({preventScroll:true})
  }
  function editor(person){
   const initial=person?.avatar??names.findIndex((_,i)=>!model.profiles.some(p=>p.avatar===i))
   render(person?'Editar perfil':'Nuevo perfil',
    '<form id="who-form"><label>Nombre<input name="name" required maxlength="32" autocomplete="off" value="'+esc(person?.name||'')+'" placeholder="Nombre del perfil"></label>'+
    '<fieldset><legend>Elige un avatar</legend><div class="who-options">'+names.map((n,i)=>'<label><input type="radio" name="avatar" value="'+i+'" aria-label="'+n+'" '+(i===initial?'checked':'')+'>'+avatar({avatar:i})+'</label>').join('')+'</div></fieldset>'+
    (!person?'<label class="who-kids"><input type="checkbox" name="kids">Perfil infantil</label><p>Solo tendrá acceso a los videos que marques como aptos en el panel de la PC.</p>':'')+
    '<div class="who-controls"><button class="primary">Guardar perfil</button><button type="button" id="who-cancel">Cancelar</button></div></form>')
   $('#who-cancel').onclick=()=>chooser()
   $('#who-form').onsubmit=e=>{
    e.preventDefault()
    const values=new FormData(e.target)
    lock(async()=>{
     const next=await call('save',{id:person?.id,name:values.get('name'),avatar:+values.get('avatar'),kids:values.has('kids')})
     await replace(next,false)
     model=await call('list')
     chooser()
    })
   }
   $('input[name=name]').focus({preventScroll:true})
  }
  // La TV se vincula al perfil activo. Solo se codifica el PIN de un uso.
  let watching
  function stopTV(){
   if(!watching)return
   const {code,timer,clock}=watching
   watching=null
   clearTimeout(timer);clearInterval(clock)
   if(code)call('cancelReceiver',{code}).catch(()=>{})
  }
  function returnToProfiles(){
   stopTV()
   chooser()
   $('#who-receive').focus()
  }
  panel.addEventListener('close',()=>{
   if(panel.open)return
   stopTV()
   if(panel.classList.contains('who-tv'))panel.replaceChildren()
  })
  panel.addEventListener('cancel',e=>{
   if(panel.classList.contains('who-tv')){e.preventDefault();returnToProfiles()}
  })
  // El mando recorre los botones visibles respetando su ubicación en pantalla.
  panel.addEventListener('keydown',e=>{
   if(!panel.open||e.defaultPrevented||$('#who-form')||e.altKey||e.ctrlKey||e.metaKey)return
   if(panel.classList.contains('who-tv')&&['Escape','Backspace','BrowserBack','GoBack'].includes(e.key)){
    e.preventDefault();e.stopPropagation();returnToProfiles();return
   }
   if(['OK','Select','Accept'].includes(e.key)&&e.target.matches('button')){
    e.preventDefault();e.stopPropagation();if(!e.repeat)e.target.click()
    return
   }
   const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
   if(!dir)return
   e.preventDefault();e.stopPropagation()
   const center=b=>{const r=b.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]}
   const [x,y]=center(e.target),[dx,dy]=dir
   let nearest,distance=Infinity
   for(const b of panel.querySelectorAll('button:not(:disabled)')){
    if(!b.getClientRects().length)continue
    const [bx,by]=center(b),ahead=(bx-x)*dx+(by-y)*dy
    const score=ahead+2*Math.abs((bx-x)*dy+(by-y)*dx)
    if(ahead>4&&score<distance){nearest=b;distance=score}
   }
   nearest?.focus()
  })
  async function television(){
   stopTV()
   const profile=model.profiles.find(p=>p.id===model.current)
   if(!profile||user()?.profile!==profile.id)throw Error('Cambió el perfil. Vuelve a abrir tu cuenta.')
   const session=watching={},current=()=>watching===session&&panel.open
   panel.classList.remove('who-tv-qr')
   panel.classList.add('who-tv')
   panel.innerHTML='<section><div class="who-tv-top"><img src="./sxmedia.png?v=18" alt="SXMEDIA">'+
    '<div class="who-tv-profile">'+avatar(profile)+'<span>'+esc(profile.name)+(profile.kids?' · Infantil':'')+'</span></div></div>'+
    '<div class="who-tv-main"><div class="who-tv-copy">'+
    '<div id="who-status" role="status">Preparando la conexión…</div><h2 id="who-title">Recibir en TV</h2>'+
    '<div id="who-pair" hidden><p id="who-help"></p><p id="who-manual"></p>'+
    '<div aria-label="Código de vinculación" class="who-digits"></div>'+
    '<div class="who-expiry">Un solo uso · Caduca en <time id="who-time" role="timer"></time></div></div>'+
    '<p class="who-error" role="alert"></p>'+
    '<div class="who-controls"><button id="who-return">'+icon('back')+'Volver</button>'+
    '<button id="who-renew" hidden>'+icon('reload')+'Nuevo código</button></div></div>'+
    '<div class="who-qr-box" hidden><svg id="who-qr" role="img" aria-label="QR de vinculación"></svg></div></div></section>'
   panel.scrollTop=0
   $('#who-return').onclick=returnToProfiles
   $('#who-return').focus({preventScroll:true})
   $('#who-renew').onclick=()=>lock(television)
   function clearCode(status){
    clearInterval(session.clock)
    $('#who-pair').hidden=$('.who-qr-box').hidden=true
    $('.who-digits').textContent=''
    $('.who-digits').removeAttribute('id')
    $('#who-qr').replaceChildren()
    $('#who-status').textContent=status
    panel.classList.remove('who-tv-qr')
   }
   function failed(message){
    if(!current())return
    stopTV()
    clearCode('Sin vincular')
    $('.who-error').textContent=message
    $('#who-renew').hidden=false
    $('#who-renew').focus({preventScroll:true})
   }
   let result
   try{result=await call('receiver',{remote:true})}
   catch(e){failed(e.message);return}
   const code=String(result.code)
   if(!/^\d{6}$/.test(code)){failed('No se pudo generar el código. Vuelve a intentarlo.');return}
   if(!current()){call('cancelReceiver',{code}).catch(()=>{});return}
   session.code=code
   let qr=false
   if(result.remote===true&&typeof window.SxQR==='function'){
    try{
     const svg=$('#who-qr')
     window.SxQR(svg,'https://sxmmy123.github.io/Sxmedia/#tv='+code)
     qr=!!svg.childElementCount
    }catch{} // El código manual funciona también sin el generador de QR.
   }
   panel.classList.toggle('who-tv-qr',qr)
   $('.who-qr-box').hidden=!qr
   $('#who-help').textContent=qr?'Escanea el QR con tu celular y entra en Sxmedia con este mismo perfil.':'Abre Sxmedia en otro dispositivo y entra con este mismo perfil.'
   $('#who-manual').textContent=(qr?'O elige':'Elige')+' «Ver en TV» en el reproductor e introduce este código.'
   $('.who-digits').textContent=code
   $('.who-digits').id='who-code'
   $('#who-pair').hidden=$('#who-renew').hidden=false
   const until=Date.now()+300000
   function tick(){
    const seconds=Math.ceil((until-Date.now())/1000)
    if(seconds<=0){failed('El código caducó. Genera otro para continuar.');return}
    $('#who-time').textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
   }
   tick()
   session.clock=setInterval(tick,1000)
   const waiting='Esperando conexión'
   $('#who-status').textContent=waiting
   let failures=0
   async function poll(){
    if(!current())return
    let delivery
    try{
     delivery=await call('receive',{code})
    }catch(e){
     if(!current())return
     if((!e.status||e.status>=500)&&++failures<=3){
      $('#who-status').textContent='Reconectando…'
      session.timer=setTimeout(poll,3000)
     }else failed(e.message)
     return
    }
    if(!current())return
    if(delivery.waiting){
     if(failures)$('#who-status').textContent=waiting
     failures=0
     session.timer=setTimeout(poll,2000)
     return
    }
    session.code=null
    clearCode('TV vinculada')
    $('#who-renew').hidden=true
    try{
     const start=await receive(delivery)
     if(!current())return
     stopTV()
     panel.close()
     start()
    }catch(e){failed(e.message)}
   }
   session.timer=setTimeout(poll,1200)
  }
  function devices(){
   render('Tus dispositivos','<p>Estos navegadores pueden volver a entrar sin escribir la contraseña.</p><div class="who-list">'+(model.devices.map((d,i)=>'<div><div><b>'+esc(d.label)+'</b><small>'+(d.used?'Último acceso · '+esc(new Date(d.used).toLocaleString('es-BO',{dateStyle:'medium',timeStyle:'short'})):'Vinculado')+'</small></div>'+(d.current?'<span>Este dispositivo</span>':'<button data-d="'+i+'">Desvincular</button>')+'</div>').join('')||'<p>No hay dispositivos recordados.</p>')+'</div><div class="who-controls"><button id="who-back">Volver</button></div>')
   $('#who-back').onclick=()=>chooser()
   if(window.SxRemote)$('#who-back').focus({preventScroll:true})
   for(const b of panel.querySelectorAll('[data-d]'))b.onclick=()=>lock(async()=>{
    if(!confirm('¿Cerrar la sesión en ese navegador?'))return
    await call('forget',{key:model.devices[+b.dataset.d].key})
    model=await call('list')
    devices()
   })
  }
  const open=()=>lock(async()=>{
   render('Tus perfiles','<p>Cargando…</p><div class="who-controls"><button id="who-out">Cerrar sesión</button></div>')
   $('#who-out').onclick=exit
   model=await call('list')
   if(panel.open)chooser()
  })
  const receiveTV=()=>lock(async()=>{
   if(!user()?.member||watching)return
   if(!panel.open){
    render('Recibir en TV','<p>Preparando el perfil…</p>')
    model=await call('list')
   }
   if(panel.open)await television()
  })
  const first=async function(){
   if(!user()?.member)return
   const flag='sx-first-'+user().profile
   try{
    if(sessionStorage.getItem(flag))return
    sessionStorage.setItem(flag,'1')
   }catch{return}
   if(!user().kids)await open()
  }
  async function heartbeat(){
   const s=user()
   if(!s?.member||document.hidden)return
   try{
    const current=await call('ping')
    if(current.profile!==s.profile||current.kids!==s.kids)location.reload()
   }catch(e){if(e.status===409)location.reload()}
  }
  document.addEventListener('visibilitychange',heartbeat)
  window.addEventListener('storage',e=>{if(e.key==='sx-profile-change'&&user()?.member)heartbeat()})
  setInterval(heartbeat,40000)
  return {open,first,receiveTV}
 }
 return {avatar,init}
})()
