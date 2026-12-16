'use strict'
window.SxFamily=(()=>{
 const palette=['#b71532','#1275b9','#d75012','#00826e','#8051c3','#313657','#ca4070','#867136']
 const names=['Cereza','Océano','Mandarina','Bosque','Violeta','Noche','Fresa','Miel']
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
    '<div class="who-controls">'+(!kid?'<button id="who-edit">'+(edit?'Listo':'Editar perfiles')+'</button>'+(remote?'<button id="who-devices">Dispositivos</button>':''):'')+
    '<button id="who-receive">Recibir en TV</button><button class="install" data-install hidden>Instalar</button><button id="who-out">Cerrar sesión</button></div>'+
    (!kid?'<p class="who-note">Cada perfil tiene su propia lista, sus recomendaciones y su progreso.</p>':''))
   install()
   if($('#who-edit'))$('#who-edit').onclick=()=>chooser(!edit)
   if($('#who-add'))$('#who-add').onclick=()=>editor()
   if($('#who-devices'))$('#who-devices').onclick=devices
   $('#who-out').onclick=()=>lock(exit)
   $('#who-receive').onclick=()=>lock(television)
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
  let watching=''
  function stopTV(){
   const code=watching
   watching=''
   if(code)call('cancelReceiver',{code}).catch(()=>{})
  }
  panel.addEventListener('close',stopTV)
  async function television(){
   const {code}=await call('receiver')
   if(!panel.open){call('cancelReceiver',{code}).catch(()=>{});return}
   watching=code
   render('Recibir en TV','<p>En el otro equipo, entra con el mismo perfil, abre el video y elige <b>Ver en TV</b>. Introduce este código.</p>'+
    '<div aria-label="Código de vinculación" id="who-code">'+esc(code)+'</div><p>Un solo uso · Válido durante 5 minutos</p><div class="who-controls"><button id="who-return">Cancelar</button></div>')
   $('#who-return').onclick=()=>{stopTV();chooser()}
   const poll=async()=>{
    if(watching!==code||!panel.open)return
    try{
     const result=await call('receive',{code})
     if(watching!==code||!panel.open)return
     if(result.waiting){setTimeout(poll,2500);return}
     watching=''
     const play=await receive(result)
     if(!panel.open)return
     panel.close()
     play()
    }catch(e){
     if(watching===code)stopTV()
     if($('.who-error'))$('.who-error').textContent=e.message
    }
   }
   setTimeout(poll,2000)
  }
  function devices(){
   render('Tus dispositivos','<p>Estos navegadores pueden volver a entrar sin escribir la contraseña.</p><div class="who-list">'+(model.devices.map((d,i)=>'<div><div><b>'+esc(d.label)+'</b><small>'+(d.used?'Último acceso · '+esc(new Date(d.used).toLocaleString('es-BO',{dateStyle:'medium',timeStyle:'short'})):'Vinculado')+'</small></div>'+(d.current?'<span>Este dispositivo</span>':'<button data-d="'+i+'">Desvincular</button>')+'</div>').join('')||'<p>No hay dispositivos recordados.</p>')+'</div><div class="who-controls"><button id="who-back">Volver</button></div>')
   $('#who-back').onclick=()=>chooser()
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
  return {open,first}
 }
 return {avatar,init}
})()
