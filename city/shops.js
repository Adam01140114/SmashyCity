import {mix,tutorial} from './region.js'

// Names, hours, window merchandise and awning colours travel together.
const districts={
 'Old town':[
  ['LOLA BAKES',5,17,'bread','#a44432'],['FINCH BOOKS',9,19,'books','#275849'],
  ['IRIS FLOWERS',7,18,'flowers','#964961'],['EL SOL',11,23,'food','#bd5729']],
 'Sunset Strip':[
  ['SIDE B',12,1,'records','#733a88'],['HOT SLICE',11,3,'food','#c63656'],
  ['NIGHT OWL',17,5,'coffee','#265198'],['POPPY',10,22,'flowers','#b74480']],
 'Downtown':[
  ['FIRST LIGHT',5,15,'coffee','#25505b'],['STACK PRESS',7,19,'books','#375482'],
  ['NOON DELI',8,18,'food','#98553a'],['AFTER FIVE',16,2,'records','#503377']],
 'Bluewater Bay':[
  ['SURF CLUB',6,19,'boards','#16868b'],['PIER 8',10,22,'food','#155088'],
  ['TIDE COFFEE',5,16,'coffee','#216759'],['SAND DOLLAR',8,21,'boards','#ca5834']],
 'Freight yards':[
  ['SHIFT CAFE',4,15,'coffee','#804534'],['BOXCAR',15,2,'food','#3f5b71'],
  ['NUT & BOLT',6,18,'tools','#ba562a'],['YARD SALE',9,20,'records','#56577a']]
}
const services={3:['BODY SHOP',0,24,'tools','#31598b'],6:['QUICK FUEL',0,24,'tools','#166c64']}
const aliases=['MILO','JUNE','ROSA','LEN','MAX','KIT','IVY','SOL']
export function tenants(seed,b,zone){
 if(b.site||b.secret||b.bw||b.lake||tutorial(b.i,b.j))return
 // The bay itself is mostly water. Put surf shops on its landward edges.
 const waterfront=!b.landmark&&b.items.some(o=>o.type==='shop')&&[1,-1].some(d=>zone(seed,b.i+d,b.j)==='Bluewater Bay')
 const district=waterfront?districts['Bluewater Bay']:districts[b.zone]||districts['Sunset Strip']
 const offset=mix(seed,b.i,b.j)%4
 let k=0
 for(const o of b.items){
  if(o.type!=='shop'&&o.type!=='diner')continue
  const n=mix(seed^177,Math.round(o.x),Math.round(o.y))
  const service=o.type==='shop'&&services[o.style]
  const [brand,start,end,kind,color]=service||district[(offset+k++)%4]
  const name=!service&&n%3===0?aliases[(n>>>6)%aliases.length]+"'S "+({food:'GRILL',bread:'BAKERY',coffee:'CAFE',records:'VINYL',books:'BOOKS',flowers:'BLOOMS',boards:'SURF',tools:'TOOLS'})[kind]:brand
  o.shop={name,start,end,kind,color,trim:n%3}
 }
}
export const openAt=(o,h=13)=>!o?.shop||((h-o.shop.start+24)%24<(o.shop.end-o.shop.start+24)%24||o.shop.end===24)
export const hours=o=>o.shop.end===24?'24 H':o.shop.start+':00 to '+o.shop.end+':00'
export const closedText=o=>o.shop.name+' · Opens at '+o.shop.start+':00'
export function shutter(o,h){
 const {start,end}=o.shop
 if(end===24)return 0
 if(!openAt(o,h))return 1
 return Math.max(0,1-8*Math.min((h-start+24)%24,(end-h+24)%24))
}
export const bases=new WeakMap()
export function shopLife(s,g,b){
 for(const o of b.items){
  if(!o.shop||o.gone||o.wreck)continue
  const base=bases.get(o)
  if(base==null)continue
  const drop=shutter(o,g.hour),y=o.y-o.l/2-.42
  const box=(x,z,w,l,h,c)=>s.box(o.x+x,y,base+z,w,l,h,c)
  if(drop>.005){
   const h=drop*3.1
   box(0,3.31-h/2,o.w-.16,.12,h,0x41495c)
   for(let i=1;i<10*drop;i++)s.box(o.x,y-.08,base+3.3-i*.31,o.w-.24,.06,.041,0x758092)
   box(0,3.3-h,o.w-.1,.22,.12,0x242c3e)
  }
  const on=openAt(o,g.hour)
  s.box(o.x,y-.14,base+2.44,1.24,.12,.49,0x162534)
  s.box(o.x,y-.22,base+2.44,.95,.05,.16,on?0x67ffc5:0xff664e)
  if(on)for(const d of [-1,1])box(d*o.w*.29,3.14,o.w*.32,.21,.09,0xffe8a5)
 }
}
export function windowGoods(m,o,x,f){
 const B=m.box.bind(m),kind=o.shop.kind
 for(let i=-1;i<=1;i++){
  const u=x+i*.96,c=['#f08252','#68bec5','#ffcc5d'][i+1]
  if(kind==='boards'){
   B(u,f+1.6,1.29,.54,.16,1.19,c);B(u,f+1.6,2.47,.32,.16,.19,c)
   B(u,f+1.49,1.35,.08,.07,1.15,'#fff6d6')
  }else if(kind==='flowers'){
   B(u,f+1.6,1.3,.42,.46,.37,'#b65b38')
   for(const j of [-1,0,1]){
    B(u+j*.2,f+1.59,1.66,.08,.1,.35,'#548847')
    B(u+j*.2,f+1.59,1.94+.13*(j===0),.24,.22,.25,j?c:'#ffe4dd')
   }
  }else if(kind==='books'){
   for(let k=-1;k<=1;k++)B(u+k*.24,f+1.6,1.3,.21,.39,.67+.12*k,k?c:'#fff0cd')
  }else if(kind==='records'){
   B(u,f+1.6,1.31,.82,.13,.82,c);B(u,f+1.52,1.4,.6,.06,.6,'#232337');B(u,f+1.47,1.6,.2,.05,.2,'#ffe8bb')
  }else if(kind==='bread'){
   for(let k=0;k<3;k++)B(u,f+1.7-k*.22,1.3+.16*k,.78,.24,.22,k%2?'#ffc571':'#e69544')
  }else if(kind==='tools'){
   B(u,f+1.6,1.3,.75,.48,.5,'#b03837');B(u,f+1.33,1.6,.74,.08,.09,'#eeeae0')
  }else{
   B(u,f+1.5,1.31,.33,.33,.46,'#fff6d9');B(u,f+1.5,1.49,.35,.35,.18,c)
   B(u,f+.69,.38,.15,.15,.55,'#40495b');B(u,f+.69,.93,.55,.52,.12,o.shop.color)
  }
 }
}
