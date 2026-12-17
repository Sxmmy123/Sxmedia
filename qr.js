'use strict'
// QR versión 3-L, modo byte y máscara 0. Cabe el enlace de vinculación
// completo (hasta 53 bytes) sin enviarlo a un servicio de terceros.
window.SxQR=function(svg,url){
 const data=new TextEncoder().encode(url)
 if(data.length>53)throw Error('El enlace no cabe en el QR.')
 const bits=[]
 function put(n,count){for(let i=count-1;i>=0;i--)bits.push(n>>i&1)}
 put(4,4)
 put(data.length,8)
 for(const b of data)put(b,8)
 put(0,4)
 for(let pad=0;bits.length<440;pad++)put(pad%2?17:236,8)
 // Un bloque de 55 bytes de datos y 15 de corrección Reed–Solomon.
 function product(a,b){
  let r=0
  while(b){if(b&1)r^=a;b>>=1;a=(a<<1)^(a&128?0x11d:0)}
  return r
 }
 let poly=[1],root=1
 for(let i=0;i<15;i++){
  const next=[...poly,0]
  poly.forEach((v,j)=>next[j+1]^=product(v,root))
  poly=next
  root=product(root,2)
 }
 const rem=Array(15).fill(0)
 for(let i=0;i<440;i+=8){
  const byte=bits.slice(i,i+8).reduce((v,b)=>2*v+b,0)
  const factor=byte^rem.shift()
  rem.push(0)
  for(let j=0;j<15;j++)rem[j]^=product(poly[j+1],factor)
 }
 for(const b of rem)put(b,8)
 const a=Array.from({length:29},()=>Array(29).fill(null))
 function square(x,y,n){
  for(let j=-n;j<=n;j++)for(let i=-n;i<=n;i++){
   if(a[y+j]?.[x+i]!==null)continue
   const distance=Math.max(Math.abs(i),Math.abs(j))
   a[y+j][x+i]=distance===n-1||distance<n-2
  }
 }
 square(3,3,4);square(25,3,4);square(3,25,4)
 for(let i=8;i<21;i++)a[6][i]=a[i][6]=!(i&1)
 for(let y=20;y<=24;y++)for(let x=20;x<=24;x++)a[y][x]=Math.max(Math.abs(x-22),Math.abs(y-22))!==1
 for(let i=0;i<15;i++){
  const b=!!(0x77c4>>i&1)
  a[i<6?i:i<8?i+1:i+14][8]=b
  a[8][i<8?28-i:i===8?7:14-i]=b
 }
 a[21][8]=true
 let k=0,up=true,path=''
 for(let col=28;col>0;col-=2){
  if(col===6)col--
  for(let j=0;j<29;j++){
   const y=up?28-j:j
   for(const x of [col,col-1])if(a[y][x]===null)a[y][x]=(bits[k++]||0)^((x+y)%2===0)
  }
  up=!up
 }
 for(let y=0;y<29;y++)for(let x=0;x<29;x++)if(a[y][x])path+='M'+x+' '+y+'h1v1h-1z'
 svg.setAttribute('viewBox','-4 -4 37 37')
 svg.setAttribute('shape-rendering','crispEdges')
 svg.innerHTML='<rect x="-4" y="-4" width="37" height="37" fill="#fff"/><path fill="#09090b" d="'+path+'"/>'
}
