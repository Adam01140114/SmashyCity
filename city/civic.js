import {windowGoods,openAt} from './shops.js'
import {logical} from './alignment.js'
import {mix,tutorial} from './region.js'
import {bldg} from './world.js'

// Reuse empty building pads only after the road builder has cleared its right of way.
// Preserve every unrelated item's id so saved world changes still apply.
export function civicPlan(seed,b){
 if(b.rural||b.coast||b.lake||b.bw||b.landmark||b.site||b.hw||b.hw2||b.over||tutorial(b.i,b.j))return
 const pad=b.items.find(o=>o.type==='glass'&&Math.abs(o.x-b.x-24)>bldg().step/2-1)
 if(!pad)return
 const x=pad.x,y=pad.y+4,n=mix(seed,b.i,b.j)
 const existing=b.items.filter(o=>Math.abs(o.x-x)<6&&Math.abs(o.y-y)<5)
 if(existing.length!==4||existing.some(o=>!['glass','crate','dumpster'].includes(o.type)))return
 const kind=b.zone==='Freight yards'?'parking':['square','playground','parking','patio'][n%4]
 b.items=b.items.filter(o=>!existing.includes(o))
 b.court={x,y,kind,n}
 b.key=(b.zone==='Freight yards'?'yard':'court')+'/'+kind+(x-b.x<24?'w':'e')+(y-b.y<24?'s':'n')
 const add=(type,u,v,w,l,h,mat,extra={})=>b.items.push({x:x+u,y:y+v,type,w,l,h,mat,block:!!mat,style:n%4,owner:b.id,id:b.id+'/court'+b.items.length,...extra})
 if(kind==='parking'){
  add('vehicle',0,0,1,1,0,null,{model:n%3?'sedan':'van',dir:y-b.y>24?0:Math.PI})
 }else if(kind==='square')add('basin',0,0,3.2,3.2,1,'stone')
 else if(kind==='playground')add('playset',0,0,4,2.7,2.8,'metal')
 else for(const k of [-1,1])add('parasol',k*2.65,0,1.5,1.5,2.45,'wood')
 if(kind!=='parking'){
  const v=y-b.y<24?4.14:-4.14
  const bedW=Math.min(3.5,bldg().room/2-1.25), spread=bedW/2+1.35
  for(const k of [-1,1])add('gardenBed',k*spread,v,bedW,.84,.9,'wood')
 }
}

// Built once per streamed mesh, with the same foundation as the storefront.
export function display(m,o,accent){
 const {w,l,h,style:s}=o,B=m.box.bind(m),f=-l/2
 B(0,1.45,0,w,l-2.9,h,'#fff0d3')
 B(0,f+1.43,3.15,w,2.96,h-3.15,'#fff0d3')
 B(0,f+1.45,.31,w,2.92,.09,'#d1bca5')
 B(0,f+2.86,.4,w,.09,2.76,'#213244')
 for(const k of [-1,1]){
  B(k*(w/2-.13),f+1.45,.4,.26,2.9,2.8,'#fff0d3')
  B(k*1.1,f+1.45,.4,.12,2.9,2.8,'#29354a')
  const x=k*w*.29
  B(x,f+1.78,.42,w*.31,.85,.79,accent)
  B(x,f+1.78,1.21,w*.32,.95,.08,'#ffe1ad')
  B(x,f+1.6,3,.05,.05,.18,'#282d3d')
  B(x,f+1.6,2.78,.68,.61,.22,'#ffce71')
  if(o.shop){windowGoods(m,o,x,f);continue}
  const food=[0,4,5,8,10].includes(s)
  for(let j=-1;j<=1;j++){
   const a=x+j*.97
   if(food){
    B(a,f+.69,.38,.15,.15,.55,'#40495b')
    B(a,f+.69,.93,.55,.52,.12,accent)
    B(a,f+1.52,1.29,.27,.26,.23,'#fff8d4')
   }else{
    B(a,f+1.65,1.29,.68,.56,.4+((j+s)%3)*.2,['#ffbb53','#67dad4','#fa694d'][j+1])
    B(a,f+2.52,2.04,.92,.36,.13,'#bf9871')
    B(a,f+2.52,2.17,.63,.31,.41,accent)
   }
  }
 }
}
export function architecture(m,o,b){
 if(o.wreck||!['house','office','depot'].includes(o.type))return
 const B=m.box.bind(m),{w,l,h,style:s}=o,iron='#34404f',cream='#f7ebcd'
 if(o.type==='depot'){
  for(const k of [-1,1]){
   B(k*w*.36,l*.5+.22,.3,.42,.42,h-.5,'#bb5935')
   B(k*w*.36,l*.5+.22,.35,.48,.48,.66,'#ffbf37')
  }
  B(0,l*.5+.44,3.83,w*.78,1,.22,iron)
  for(let i=0;i<6;i++)B(0,l*.5+.22,.3+i*.57,w*.69,.18,.48,'#71808b')
  return
 }
 if(o.type==='house'){
  B(0,-l/2-.66,3.37,6.7,1.47,.22,b.zone==='Old town'?'#a44333':iron)
  for(const k of [-1,1]){
   B(k*3,-l/2-1.18,.12,.23,.23,3.32,cream)
   B(k*3,-l/2-.32,1.15,1.9,.55,.35,'#a85137')
   B(k*3,-l/2-.41,1.49,1.75,.52,.26,'#63a358')
  }
  return
 }
 for(let level=1;level<=2;level++){
  const z=level*3.34+.4
  B(0,l/2+.67,z,w*.78,1.48,.17,iron)
  B(0,l/2+1.36,z+1.14,w*.78,.1,.1,cream)
  for(let j=-3;j<=3;j++)B(j*w*.127,l/2+1.36,z,.09,.1,1.19,iron)
  const x=(level===1?1:-1)*3
  B(x,l/2+.8,z+.17,1.62,.74,.48,'#b16342')
  B(x,l/2+.8,z+.64,1.57,.66,.42,'#64a349')
  if(s%2){
   for(let j=0;j<9;j++)B(-w/2-.73,(j-4)*.4,z+j*.37,1.18,.46,.12,iron)
   B(-w/2-.73,2,z+3.32,1.38,1.11,.16,iron)
  }
 }
 for(const k of [-1,1]){
  B(k*4,0,h+.24,1.45,7,.42,'#795c47')
  for(let i=-1;i<=1;i++)B(k*4,i*2.2,h+.65,1.42,2,.76+.4*((i+s+2)%2),i?'#478856':'#84af45')
 }
}
export function furnishing(m,o){
 const B=m.box.bind(m)
 if(o.type==='gardenBed'){
  B(0,0,0,3.5,.84,.47,'#a05b3b')
  B(0,0,.47,3.34,.78,.36,'#42844d')
  for(let k=-3;k<=3;k++)B(k*.45,0,.83,.26,.28,.11,k%2?'#ffaf3a':'#fff5d8')
 }else if(o.type==='basin'){
  B(0,0,0,3.2,3.2,.58,'#e1cfad');B(0,0,.58,2.91,2.91,.07,'#31bfd7')
  B(0,0,.66,.52,.52,.93,'#ebdebd');B(0,0,1.57,1.5,1.5,.18,'#eae2ce')
 }else if(o.type==='playset'){
  for(const k of [-1,1])for(const j of [-1,1])B(k*1.8,j,0,.17,.17,2.9,'#228da8')
  B(0,0,2.8,4.1,2.4,.2,'#ed6634')
  for(let i=0;i<6;i++)B(0,0,.19+i*.43,3.6,.15,.13,'#ffbd32')
 }else if(o.type==='parasol'){
  B(0,0,0,.14,.14,2.48,'#714e35');B(0,0,.83,1.5,1.5,.13,'#e5b774')
  for(let i=-2;i<=2;i++)B(i*.64,0,2.47-.09*Math.abs(i),.65,3,.19,i%2?'#fb7055':'#fff4ce')
  for(const k of [-1,1])B(0,k*1.22,.13,1.3,.44,.39,'#85402e')
 }else return false
 return true
}

export function paintCourt(b,rect){
 const {x,y,kind}=b.court,u=x-b.x,v=y-b.y
 if(kind==='parking'){
  rect(u-5.6,v-5,11.2,10,'#555d68')
  for(let j=-1.5;j<=1.5;j++)rect(u+3.4*j,v-3.3,.13,6.6,'#ffeebe')
  for(let j=-1;j<=1;j++)rect(u+3.4*j-.87,v+(v>24?-3:3),1.74,.22,'#e4bc4d')
 }else if(kind==='playground'){
  rect(u-5.4,v-5,10.8,10,'#7aaa54')
  rect(u-3.5,v-2.9,7,5.8,'#e0ad68')
 }else{
  rect(u-5.3,v-5,10.6,10,'#c49278')
  for(let j=-4;j<=4;j++){
   rect(u+j,v-5,.05,10,'#966c62')
   rect(u-5.3,v+j,10.6,.05,'#966c62')
  }
 }
}
export function routine(hour){
 if(hour<6||hour>=23)return 'quiet'
 if(hour<10||hour>=16&&hour<18)return 'commute'
 if(hour>=11&&hour<14||hour>=18&&hour<22)return 'dining'
 return 'leisure'
}
export function cityLife(s,g,b,G,d,n){
 const hour=g.hour??13,period=routine(hour),t=s.sky.reduce?0:g.t
 if(b.court){
  const {x,y,kind}=b.court,z=G(g.seed,x,y)
  if(kind==='square'){
   for(let i=0;i<9;i++){
    const a=i*2.4,u=(i/9+t*1.15)%1
    s.box(x+Math.sin(a)*u,y+Math.cos(a)*u,z+1.8+u-2*u*u,.13,.13,.29,0xb1f7ff)
   }
   if(period!=='quiet')for(let i=0;i<2;i++){
    const a=i*3+t*.39
    s.person(g,x+3*Math.cos(a),y+3*Math.sin(a),a*.34,n+i,-Math.sin(a))
   }
  }
  if(kind==='patio'&&(period==='dining'||period==='leisure')){
   for(const side of [-1,1])for(const k of [-1,1]){
    if(!b.items.some(o=>o.type==='parasol'&&!o.gone&&Math.sign(o.x-x)===side))continue
    const a=x+side*2.65,v=y+k*1.21,h=G(g.seed,a,v)
    s.box(a,v,h+.86,.42,.41,.67,side===k?0x168983:0xf37748)
    s.box(a,v,h+1.42,.38,.4,.41,k>0?0xcc875d:0xffc888)
    s.box(a,v,h+1.63,.41,.41,.14,0x453533)
    s.box(a,v-k*.26,h+.96,.4,.31,.16,0x343958)
    s.box(a,y+k*.44,z+1.06,.18,.18,.2,0xfff6dc)
   }
  }
  if(kind==='playground'&&b.items.some(o=>o.type==='playset'&&!o.gone)&&hour>=8&&hour<20)s.person(g,x+3.4,y+Math.sin(t*.52)*2,t*.14,n,.8,1)
 }
 if(b.landmark==='construction'||b.landmark==='terminal'){
  const o=b.items.find(o=>o.type==='crane')
  if(!o||o.gone||hour<6||hour>18)return
  const u=o.x+12,z=G(g.seed,o.x,o.y)+o.h-9.4,drop=4+3*Math.sin(t*.63)
  s.box(u,o.y,z-drop/2,.1,.1,drop,0x293342)
  s.box(u,o.y,z-drop-.4,3.6,1.2,.8,0xcd7433)
  for(const k of [-1,1])s.box(u+k,o.y,z-drop-.4,.19,1.26,.86,0xffcf44)
  if(b.landmark==='construction'){
   const a=b.x+29,v=b.y+22+Math.sin(t*.43)*4
   s.person(g,a,v,t*.14,n,Math.cos(t*.43),1)
   s.box(a,v,G(g.seed,a,v)+1.73,.55,.56,.16,0xffc627)
  }
 }
 if(period==='quiet'||d>67||b.landmark||b.over)return
 const nearRow=b.items.reduce((m,o)=>['diner','shop','office','house','depot'].includes(o.type)?Math.min(m,o.y-b.y):m,1e9)
 const shop=b.items.find(o=>!o.wreck&&!o.gone&&['diner','shop','office'].includes(o.type)&&o.y-b.y<=nearRow+1.5)
 if(!shop||!openAt(shop,hour))return
 if(shop.type!=='office'&&d<52){
  // The clerk moves along the counter behind the recessed front window.
  const u=shop.x+shop.w*.29+.77*Math.sin(t*.48+n),v=shop.y-shop.l/2+2.44
  const h=G(g.seed,shop.x,shop.y)
  s.box(u,v,h+1.49,.53,.38,.68,0xf8e9d4)
  s.box(u,v,h+2.04,.41,.35,.43,0xb77751)
  s.box(u,v,h+2.27,.45,.39,.12,0x493b37)
 }
 if(shop.shop)return
 // Leave the curb, pause at the entrance, then return to the sidewalk.
 const cycle=(t+n%25)%25,progress=Math.min(1,cycle/8,(25-cycle)/8)
 const x=shop.x+(1-progress)*(shop.x-b.x<24?12:-12)
 const y=b.y+7.8+Math.max(0,progress-.8)*8
 s.person(g,x,y,t*.15,n+5,progress===1?0:cycle<8?1:-1)
 if(period==='dining'&&shop.type!=='office')s.person(g,shop.x-1.04,shop.y-shop.l/2-1.25,0,n+1,0)
}

// Don't enter a green junction until there is room for the whole car beyond it.
export function exitBlocked(cars,a,node,dx,dy,seed){
 return cars.some(b=>{
  if(b===a||b.v>1.2||b.parked||Math.abs(b.z-a.z)>1.5)return false
  const [u,v]=seed==null?[b.x,b.y]:logical(seed,b.x,b.y)
  const x=u-node.x,y=v-node.y,along=x*dx+y*dy
  return along>6&&along<14&&Math.abs(x*dy-y*dx-2.7)<1.85
 })
}

// Local details ride in the static chunk mesh, sharing the building's
// actual foundation and rebuild cycle after damage.
export function streetDetail(m,o,b,seed){
 if(o.wreck||o.gone)return
 const B=m.box.bind(m),{w,l,h,type}=o
 const n=mix(tutorial(b.i,b.j)?413:seed,Math.round(o.x),Math.round(o.y))
 const iron='#364052',linen='#fff1c7',teal='#268489',red='#d64f30'
 if(type==='house'){
  const old=b.zone==='Old town',x=-w/2-.24
  // Corner mailboxes, numbered doors and washing on the shaded wall.
  B(-2,-l/2-.4,0,.13,.13,1.03,iron)
  B(-2,-l/2-.4,1,.54,.55,.36,old?red:teal)
  B(-2,-l/2-.7,1.18,.36,.05,.06,iron)
  B(1.73,-l/2-.16,2.47,1.11,.16,.49,iron)
  m.text(String(100+n%880),1.73,-l/2-.26,2.72,.32,linen,1)
  if(old||n%3===1){
   for(const side of [-1,1])B(x,side*4,3.58,.9,.09,.09,iron)
   for(let j=0;j<8;j++){
    const height=k=>3.62-.41*Math.sin(k*Math.PI/8)
    m.line(iron,.055,x-.38,j-4,height(j),x-.38,j-3,height(j+1))
    if((n>>j)&1)continue
    B(x-.39,j-3.5,height(j)-.96,.086,.76,1.01,[linen,teal,'#ed9256','#476599'][(n+j)%4])
   }
  }else{
   for(const d of [-1,1]){
    B(d*2,0,h+2.49,3.23,2.34,.14,iron)
    for(let j=0;j<4;j++)B(d*2-.34*3+j*.68,0,h+2.63,.63,2.18,.05,'#416984')
   }
  }
 }else if(type==='depot'){
  const x=w/2-1.7
  for(const d of [-1,1]){
   B(d*x,0,h,.94,.94,3+n%5,iron)
   for(let k=1;k<4;k++)B(d*x,0,h+k*.72,1,1,.29,red)
   B(d*x,0,h+3+n%5,1.36,1.36,.24,iron)
  }
  B(0,-l/2-.14,h-1.62,8,.21,1.32,iron)
  m.text(['IRON & CO','PACIFIC STEEL','FOUNDRY 09','UNION FREIGHT'][n%4],0,-l/2-.27,h-.95,.75,'#ffcb59',7.6)
 }else if(type==='barn'&&w>9){
  B(0,-l/2-.19,0,4.36,.31,4.6,'#813828')
  for(const d of [-1,1]){
   B(d*2.14,-l/2-.42,0,.24,.23,4.68,linen)
   m.line(linen,.22,d*2,-l/2-.48,.25,-d*2,-l/2-.48,4.24)
  }
  B(0,-l/2-.4,4.44,5,.45,.25,linen)
  B(0,-l/2-.33,5.11,6,.23,1.16,'#266456')
  m.text(['FRESH PEACHES','ORCHARDS','FARM EGGS'][n%3],0,-l/2-.51,5.7,.67,linen,5.6)
 }else if(type==='umbrella'&&b.zone==='Bluewater Bay'){
  for(const d of [-1,1]){
   B(d,0,.05,.66,1.78,.12,d===1?teal:red)
   for(let k=0;k<4;k++)B(d,k*.44-.7,.18,.67,.11,.025,linen)
  }
  B(.34,.9,0,.67,.49,.44,teal);B(.34,.9,.44,.7,.55,.11,linen)
 }else if(type==='pine'&&n%3===0&&h>7){
  for(let j=0;j<5;j++){
   const a=n+j*2.4,dx=Math.cos(a),dy=Math.sin(a)
   B(dx,dy,-.45,.68,.72,.85+(j%3)*.22,j%2?'#577f43':'#42663d')
   if(j%2)B(dx,dy,.85,.32,.37,.22,n%2?'#fba655':'#edd7ea')
  }
 }
}
