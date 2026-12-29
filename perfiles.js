'use strict'
window.SxFamily=(()=>{
 // La posición en esta lista es el número de avatar que guarda la cuenta.
 const names=['Panda rojo','Pingüino','Gato naranja','Dinosaurio','Búho lunar','Robot espacial','Conejita','León rey']
 const colors=[
  ['#ff8291','#c51547'],['#56deff','#2453cf'],['#ffde66','#ed6422'],['#55ebcf','#057b87'],
  ['#bf94ff','#5520a5'],['#505ca9','#0a1239'],['#ffacd4','#dc326c'],['#ffe278','#dd7a11']
 ]
 let serial=0
 function avatar(p){
  const i=Number.isInteger(p.avatar)&&colors[p.avatar]?p.avatar:Math.abs(Number(p.id)||0)%names.length
  const uid='who'+(++serial)+'-',defs=[]
  const shade=(a,b,c)=>{
   const id=uid+defs.length
   defs.push('<linearGradient id="'+id+'" x1=".32" y1="0" x2=".68" y2="1">'+
    '<stop stop-color="'+a+'"/>'+(c?'<stop offset=".58" stop-color="'+b+'"/>':'')+
    '<stop offset="1" stop-color="'+(c||b)+'"/></linearGradient>')
   return 'url(#'+id+')'
  }
  const path=(fill,d)=>'<path fill="'+fill+'" d="'+d+'"/>'
  const line=(color,w,d)=>'<path fill="none" stroke="'+color+'" stroke-width="'+w+'" d="'+d+'"/>'
  const oval=(fill,x,y,rx,ry=rx)=>'<ellipse fill="'+fill+'" cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'"/>'
  const box=(fill,x,y,w,h,r)=>'<rect fill="'+fill+'" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'"/>'
  const group=(transform,art)=>'<g transform="'+transform+'">'+art+'</g>'
  const pair=part=>part+group('translate(128 0) scale(-1 1)',part)
  const spark=(x,y,s=1)=>group('translate('+x+' '+y+') scale('+s+')',path('#fff9df','M0-7Q1-1 6 0 1 1 0 7-1 1-6 0-1-1 0-7'))
  const ink='#23182e',cream=shade('#fffdf3','#ffdfb5'),snow=shade('#fff','#f1f6ff','#bfdafa')
  const eye=(x,y,r=6)=>oval(ink,x,y,r,r*1.18)+oval('white',x-r*.29,y-r*.47,r*.34)+oval('#887094',x+r*.3,y+r*.5,r*.16)
  const nose=(y)=>group('translate(0 '+y+')',path(ink,'M57 0C57-4 71-4 71 0Q70 5 64 6 58 5 57 0')+oval('#fff7',62,-1,2.3,.95))
  const grin=(y)=>group('translate(0 '+y+')',path('#521d33','M54 0Q64 4 74 0C72 15 56 15 54 0')+path('#ff7883','M57 7Q64 4 71 7Q64 16 57 7'))
  const sky=box(shade(...colors[i]),0,0,128,128,0)
  let art=''
  switch(i){
   case 0:{ // Panda rojo
    const fur=shade('#ffac45','#f85721','#ae2037'),mask=shade('#c53824','#6c1631')
    art=spark(14,55,.65)+spark(108,12,.75)+
     oval('#481931',64,129,39,31)+oval('#7c2636',64,133,23,28)+
     pair(path(cream,'M19 60Q8 43 14 22C17 9 39 23 50 36L47 53Z')+
      path('#662036','M23 51Q17 39 20 25Q33 27 42 40Z'))+
     path(fur,'M14 76L9 74 16 66Q19 37 49 31L43 26 60 28 55 20Q74 22 81 31 109 39 112 66L119 74 114 76Q117 107 64 115 11 109 14 76')+
     pair(path(mask,'M15 78Q22 57 39 58C53 59 52 75 61 84L52 105Q20 99 15 78')+
      path(cream,'M15 68Q22 86 44 82L59 86 64 114Q31 116 12 94L20 94Q9 87 10 80L15 81Z')+
      path('#fff2d5','M31 52Q33 43 46 45C55 46 52 56 45 55Q36 51 31 55')+
      eye(41,70,6.9)+oval('#ff9778',31,84,6,3))+
     oval('#ffe1b9',64,111,4,3)+oval(cream,64,94,23,16)+grin(93)+
     pair(line('#672638',2.6,'M64 89Q59 97 51 92'))+nose(84)
    break
   }
   case 1:{ // Pingüino con auriculares
    const navy=shade('#244487','#071b43'),orange=shade('#ffec69','#ff8720')
    art=spark(109,18)+spark(11,49,.6)+
     line('#142354',11,'M14 80V60A50 50 0 0 1 114 60V80')+
     line('#668cff',3,'M18 40C36 0 95 0 110 41')+
     oval(navy,64,83,49,63)+
     path(snow,'M64 58C40 22 21 56 25 86Q28 108 64 113 100 108 103 86C107 56 88 22 64 58')+
     pair(box('#102651',6,60,18,37,8)+box(orange,5,61,12,32,6)+
      line('#fff6b6',2.6,'M9 70V76')+oval('#ffac96',37,84,7,4)+line('#121e40',5,'M36 71Q42 60 49 71'))+
     path('#b64722','M49 79Q64 77 79 79Q64 105 49 79')+
     path(orange,'M48 79Q64 60 80 79Q64 89 48 79')+
     path('#a20d37','M32 107L101 106 91 128H28Z')+
     path('#ff3547','M26 99Q65 112 103 99L104 111Q61 128 23 110Z')+
     path('#ff5660','M83 112L101 108 110 128H88Z')+line('#fff3c2',2.7,'M89 122L104 118')
    break
   }
   case 2:{ // Gato atigrado
    const fur=shade('#ffd253','#ff9825','#e2600a'),stripe='#c84a14'
    art=spark(10,49,.7)+spark(105,9,.55)+oval(cream,64,129,40,31)+
     pair(path(fur,'M15 64Q5 37 14 13Q25 10 51 36L47 59Z')+
      path('#ef6952','M21 49Q15 37 18 21Q31 26 40 42Z'))+
     path(fur,'M12 80C10 49 32 30 64 30S118 49 116 80Q115 113 64 117 13 113 12 80')+
     path(stripe,'M57 30H71Q64 67 57 30')+
     pair(path(stripe,'M36 36L47 32Q51 60 36 36M13 68L12 77Q44 72 13 68M13 82L15 91Q44 81 13 82')+
      oval(cream,41,68,14,15)+oval('#439c80',42,68,11.5,13)+eye(43,67,8.8)+
      path(cream,'M14 89Q26 94 44 86L64 86V117Q25 116 14 89')+
      line('#70291f',2.3,'M30 85L7 82M31 92L11 97'))+
     oval(cream,64,95,21,16)+nose(84)+pair(line('#632132',2.7,'M64 90Q59 101 51 94'))
    break
   }
   case 3:{ // Dinosaurio
    const jade=shade('#c2f76b','#64d94e','#14996c'),glass=shade('#212656','#0d172c')
    art=spark(111,27,.84)+spark(92,14,.45)+
     path('#ff9833','M22 110Q-3 104 15 89 0 78 17 68 1 52 25 45 18 27 40 30 42 10 62 23 80 11 83 34Z')+
     path(jade,'M16 128Q19 112 19 69Q18 27 56 25 90 23 96 62C126 62 130 106 90 110L86 128Z')+
     path('#fff397','M48 128Q52 103 71 100L109 99Q104 108 89 110L88 128Z')+
     oval('#22975c',31,85,4)+oval('#22975c',39,93,3)+oval('#22975c',30,98,2)+
     path('#fffdf0','M71 97L77 108 83 97M90 98L96 105 101 97')+
     line('#193340',3.6,'M56 89Q79 103 114 94')+
     oval('#196254',95,80,2.6,3.5)+oval('#196254',109,79,2.6,3.5)+
     group('rotate(-5 64 58)',line('#162037',6,'M16 53H107')+
      path(glass,'M28 51H67L65 65Q63 76 48 76T31 66ZM74 51H107L104 65Q102 76 89 76T76 65Z')+
      path('#709beb','M35 61L42 54H49L36 67ZM81 60L87 54H94L82 66Z')+
      line('#bed9ff',1.8,'M42 67L55 54M88 66L100 54'))+spark(107,47,.84)+
     path('#19456b','M11 113L52 121 47 128H5ZM89 114L83 128H101Z')+line('#e5fff2',3,'M13 117L44 124')
    break
   }
   case 4:{ // Búho lunar
    const plum=shade('#914be9','#451773','#2d165c'),lilac=shade('#ffd3fa','#b28aef')
    art=spark(18,11,.6)+spark(8,50,.45)+spark(103,15,.84)+
     oval(plum,64,120,41,35)+
     path(lilac,'M32 104Q64 89 96 104L84 130H44Z')+
     pair(path('#8551bc','M48 114L57 117 53 121ZM54 124L64 126 61 130Z'))+
     path(plum,'M16 54Q7 35 10 19L36 32Q64 22 92 32L118 19Q121 35 112 54C134 126-6 126 16 54')+
     pair(oval(lilac,41,71,28,30)+oval('#501d6e',42,70,22)+
      oval(shade('#fff49e','#ff9f32'),42,70,18)+eye(43,69,12.8)+
      path('#ba7af4','M14 28Q21 42 40 43L33 38Q45 38 59 50Q53 38 32 35Z')+
      path('#ffadce','M25 89L37 93 32 97Z'))+
     path('#ffb32e','M54 83L64 76 74 83 64 97Z')+
     path('#ffea8e','M54 83L64 76 64 94Z')+
     path('#ffe890','M57 31A10 10 0 1 0 73 37Q59 42 57 31')+spark(69,30,.52)
    break
   }
   case 5:{ // Robot espacial
    const shell=shade('#fff','#cbdfff','#7694ce'),visor=shade('#304571','#111636','#10112a')
    art=pair(spark(13,22,.73)+spark(11,104,.48)+oval('#a7baff',27,14,1.4))+
     oval(shell,64,132,39,35)+box('#293559',44,100,40,15,5)+box('#5ce9ff',55,118,18,5,2.5)+
     line('#d8deff',5,'M64 30V12')+oval('#ff4e62',64,13,7)+oval('#ffbcc4',62,11,2.5)+
     pair(box('#202046',6,57,19,33,8)+box('#ff8848',6,61,10,24,5)+line('#ffce6c',2.6,'M10 68v7'))+
     box(shell,14,26,100,81,33)+
     box('#6988c1',19,39,90,61,26)+box(visor,20,42,88,55,24)+
     path('#fff2','M24 66Q25 46 46 46H73L58 52Q36 54 24 70')+
     pair(box('#57f4ff',39,58,9,20,4.5)+box('#d5ffff',41,59,5,7,2.5)+
      line('#ed739f',2.6,'M35 80h6'))+
     line('#7ff5ff',3,'M57 79Q64 86 71 79')+
     line('#fff',3,'M33 38Q40 32 53 32')+spark(107,35,.85)
    break
   }
   case 6:{ // Conejita
    const pink=shade('#f67693','#ffc3ae')
    art=path('#ffeced','M102 30Q90 20 97 16 101 14 104 19 112 13 112 20Q112 24 102 30')+spark(18,40,.75)+
     group('rotate(-18 46 52)',oval(snow,46,34,14,33)+oval(pink,46,35,7,24))+
     path(snow,'M66 50Q66 0 80 6C94 8 90 30 85 50Z')+path(pink,'M72 46Q72 10 80 14T79 47Z')+
     oval(snow,64,131,34,31)+
     path(snow,'M24 76C23 24 105 24 104 76Q115 88 104 100C90 118 38 118 24 100Q13 88 24 76')+
     pair(oval('#ffa1ae',34,87,8,4.5))+
     eye(83,74,7.3)+line(ink,4,'M36 76Q42 66 50 75M88 70L92 66')+
     path('#db6378','M59 82Q64 78 69 82L64 87Z')+
     pair(line('#67344d',2.4,'M64 87Q59 95 54 88'))+
     path('#f63868','M63 116Q34 97 40 126L64 121 88 126Q94 97 63 116')+oval('#ff7987',64,118,7)+
     spark(106,55,.66)
    break
   }
   case 7:{ // León
    const mane=shade('#cb5818','#813023'),gold=shade('#fffa95','#ffaa0d')
    art=spark(11,41,.7)+spark(97,11,.6)+
     path(mane,'M64 28Q87 13 100 37 123 39 119 65 134 83 115 96 118 115 97 119L94 134H31L29 117Q8 114 12 92-6 78 10 61 6 39 28 36 41 16 64 28')+
     pair(oval('#ffb92c',32,52,14)+oval('#a64126',32,52,8))+
     path(shade('#ffda4f','#ff9e20'),'M27 86C21 62 38 43 58 44L67 52 74 44C103 48 112 84 95 99Q65 128 32 98Z')+
     pair(path('#a14b17','M36 65Q37 57 50 59Q44 65 36 65')+eye(45,76,6.2)+
      oval(cream,54,93,16,13)+oval('#bc7154',45,91,1.2)+oval('#bc7154',50,94,1.2))+
     grin(95)+nose(87)+
     group('rotate(-9 62 32)',path(gold,'M40 41L33 14 51 24 63 7 76 24 94 14 86 41Z')+
      box('#ffde48',39,36,48,7,3)+oval('#fff69e',33,14,3.4)+oval('#fff69e',94,14,3.4)+
      path('#f23e48','M63 18L70 26 63 34 56 26Z')+spark(63,7,.66))
    break
   }
  }
  return '<span class="who-face" data-avatar="'+i+'" aria-hidden="true">'+
   '<svg viewBox="0 0 128 128" focusable="false" stroke-linecap="round" stroke-linejoin="round"><defs>'+
   defs.join('')+'</defs>'+sky+art+'</svg></span>'
 }
 const tvIcon='<svg viewBox="0 0 24 24" width="23" height="23" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M3 9V5a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6M3 12a8 8 0 0 1 8 8m-8-4a4 4 0 0 1 4 4m-4 0h.1"/></svg>'
 const symbol=path=>'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>'
 const pen=symbol('M14 5l5 5M4 15 16 3a2 2 0 0 1 3 0l2 2a2 2 0 0 1 0 3L9 20l-6 1Z')
 const devicesIcon=symbol('M12 16H3V4h17v3M6 20h6M9 16v4M15 10h7v11h-7Z')
 const signOut=symbol('M10 4H4v16h6m6-13 5 5-5 5M9 12h12')
 function init({request,user,replace,exit,esc,install,icon,remote,receive}){
  const panel=document.createElement('dialog')
  panel.id='house';panel.setAttribute('aria-labelledby','who-title')
  document.body.append(panel)
  const $=s=>panel.querySelector(s)
  const call=(action,value={})=>request('family',{action,...value})
  const logo='<img class="who-logo" src="./sxmedia.png?v=18" alt="Sxmedia">'
  const close='<button type="button" class="who-close" aria-label="Volver al catálogo">'+icon('close')+'</button>'
  let pending=false,model
  const lock=async action=>{
   if(pending)return
   pending=true
   panel.setAttribute('aria-busy','true')
   try{await action()}
   catch(e){if($('.who-error'))$('.who-error').textContent=e.message}
   finally{pending=false;panel.removeAttribute('aria-busy')}
  }
  const render=(title,html,view='',actions='')=>{
   panel.classList.remove('who-tv','who-tv-qr')
   panel.dataset.view=view
   const content='<h2 id="who-title">'+title+'</h2>'+html+'<p class="who-error" role="alert"></p>'
   panel.innerHTML='<section>'+(view?'<div class="who-top">'+logo+close+'</div><div class="who-center">'+content+'</div>'+actions:close+content)+'</section>'
   $('.who-close').onclick=()=>panel.close()
   if(!panel.open)panel.showModal()
   panel.scrollTop=0
  }
  function chooser(edit=false){
   const kid=user().kids,people=model.profiles
   const cards=people.map((p,i)=>{
    const active=model.current===p.id
    const badge=edit?pen:active?icon('check'):''
    return '<button class="who-person" data-p="'+i+'" title="'+esc(p.name)+'" '+(active?'aria-current="true"':'')+
     (edit?' aria-label="Editar perfil de '+esc(p.name)+'"':'')+'><span class="who-portrait">'+avatar(p)+
     (badge?'<span class="who-badge" aria-hidden="true">'+badge+'</span>':'')+'</span><b>'+esc(p.name)+'</b>'+
     (p.kids?'<small>Infantil</small>':'')+'</button>'
   }).join('')
   const add=!kid&&people.length<6
   render(kid?'Modo infantil':edit?'Editar perfiles':'¿Quién está viendo?',
    '<div class="who-grid" data-count="'+(people.length+Number(add))+'">'+cards+
     (add?'<button class="who-person" id="who-add"><span class="who-portrait"><span class="who-face who-plus">'+icon('plus')+'</span></span><b>Añadir perfil</b></button>':'')+'</div>'+
    (kid?'<p>Solo puedes ver los videos que el administrador marcó como aptos. Para cambiar de cuenta, cierra sesión.</p>':'')+
    (!kid?'<button id="who-edit" aria-pressed="'+edit+'">'+(edit?icon('check')+'Listo':pen+'Editar perfiles')+'</button>':''),
    'profiles','<div class="who-utils"><button id="who-receive">'+tvIcon+'Recibir en TV</button>'+
    (!kid&&remote?'<button id="who-devices">'+devicesIcon+'Dispositivos</button>':'')+
    '<button class="install" data-install hidden>Instalar</button><button id="who-out">'+signOut+'Cerrar sesión</button></div>')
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
    '<form id="who-form"><div class="who-preview">'+avatar({avatar:initial})+'<b aria-live="polite">'+names[initial]+'</b></div>'+
    '<label class="who-name">Nombre del perfil<input name="name" required maxlength="32" autocomplete="off" value="'+esc(person?.name||'')+'" placeholder="Escribe un nombre"></label>'+
    '<fieldset><legend>Elige un avatar</legend><div class="who-options">'+names.map((n,i)=>'<label title="'+n+'"><input type="radio" name="avatar" value="'+i+'" aria-label="'+n+'" '+(i===initial?'checked':'')+'>'+avatar({avatar:i})+'<span class="who-badge">'+icon('check')+'</span></label>').join('')+'</div></fieldset>'+
    (!person?'<label class="who-kids"><input type="checkbox" name="kids">Perfil infantil</label><p>Solo tendrá acceso a los videos que marques como aptos en el panel de la PC.</p>':'')+
    '<div class="who-controls"><button class="primary">Guardar perfil</button><button type="button" id="who-cancel">Cancelar</button></div></form>','editor')
   $('.who-options').onchange=e=>{
    const index=Number(e.target.value)
    $('.who-preview .who-face').outerHTML=avatar({avatar:index})
    $('.who-preview b').textContent=names[index]
   }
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
   else if($('#who-cancel')||$('#who-back')||$('#who-edit[aria-pressed=true]')){e.preventDefault();chooser()}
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
   const center=b=>{const r=(b.querySelector('.who-portrait')||b).getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]}
   const [x,y]=center(e.target),[dx,dy]=dir
   if(panel.dataset.view==='profiles'&&dy){
    const grid=$('.who-grid')
    const last=grid.querySelector('[data-last]')||grid.querySelector('[aria-current=true]')
    if(e.target.matches('.who-person')){
     last?.removeAttribute('data-last')
     e.target.setAttribute('data-last','')
    }else if(last&&((dy<0&&e.target.id==='who-edit')||(dy>0&&e.target.matches('.who-close')))){
     last.focus()
     return
    }
   }
   let nearest,distance=Infinity
   for(const b of panel.querySelectorAll('button:not(:disabled)')){
    if(!b.getClientRects().length)continue
    const [bx,by]=center(b),ahead=(bx-x)*dx+(by-y)*dy
    const across=Math.abs((bx-x)*dy+(by-y)*dx)
    if(dx&&panel.dataset.view==='profiles'&&across>12)continue
    const score=panel.dataset.view==='profiles'?ahead+across*.38:ahead+2*across
    if(ahead>4&&score<distance){nearest=b;distance=score}
   }
   nearest?.focus()
  })
  async function television(){
   stopTV()
   const profile=model.profiles.find(p=>p.id===model.current)
   if(!profile||user()?.profile!==profile.id)throw Error('Cambió el perfil. Vuelve a abrir tu cuenta.')
   const session=watching={},current=()=>watching===session&&panel.open
   panel.dataset.view=''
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
