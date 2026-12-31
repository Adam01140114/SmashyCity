import {ROAD_EDGE} from './roadwidth.js'
import {mix} from './region.js'

// Four gravel roads peel away from the valley highway and rejoin it.
// Offset, grade and color come from the same seed as the streamed chunks.
export const loops=[
 [916,1204,1060,'Timberline','Fern Hollow'],
 [1220,1560,1390,'Glacier Road','Mirror Lake'],
 [1580,1940,1760,'Prospector Trail','Copper Junction'],
 [1960,2480,2220,'Pelican Ridge','Pacific Lookout']
]
export const loopAt=x=>x<916||x>2480?-1:x<=1204?0:x<1220?-1:x<=1560?1:x<1580?-1:x<=1940?2:x<1960?-1:3
export function offset(seed,x){
 const i=loopAt(x)
 if(i<0)return 0
 const [a,b]=loops[i],t=(x-a)/(b-a),n=mix(seed,i,439)
 return Math.sin(Math.PI*t)**2*(71+n%13+9*Math.sin(t*16+(n%31)*.21)+5*Math.cos(t*25))
}
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}
const rise=[9,10,12,20]
// THE SCALE THAT DECIDES WHAT YOU CAN SEE. The lift itself - sin(PI t)^4, one hill per loop over
// three hundred metres - is slower than a car can notice: you never crest anything on it, so the
// Fern Diner, the headframe and the beacon are all in sight from the moment you leave the highway.
// A 70 cm rise over 170 m of gravel is nothing to drive over and hides the road 90 m ahead, which is
// where "what is round the next corner" actually lives.
//
// Two things keep it honest, and the loops do not survive without either:
//  - it is multiplied by the lift, so it fades to nothing at both ends of the loop. Loop 3 crosses
//    the tidal inlet at x = 2400 on its way back down (divide.js hydro cuts the land to sea level
//    there); a version of this that held the road up across that stretch read 51% of gradient, so
//    anything added here has to vanish where the loop rejoins the valley.
//  - `calm` takes it off wherever the lift is already climbing hard. The loops inherit the valley
//    highway's own gradient, which reaches 20.4% on its own (city/divide.js), and a crest laid on
//    top of that is not a view, it is a jump.
export function shelf(seed,x,v,road,land){
 const i=loopAt(x)
 if(i<0||v<7)return land
 const dy=offset(seed,x)
 const [a,b]=loops[i],t=(x-a)/(b-a)
 const s=Math.sin(Math.PI*t)
 const lift=s**4
 const liftGrade=rise[i]*4*Math.PI*s*s*s*Math.cos(Math.PI*t)/(b-a)
 const calm=1-smooth(Math.abs(liftGrade)/.075)
 const roll=(.7*Math.sin(x/27+seed%31)+.3*Math.sin(x/15.4+seed%17))*lift*calm
 const slope=rise[i]*lift+roll
 const track=road+slope*smooth(v/Math.max(12,dy-16))
 const power=(1-smooth((v-dy-21)/79))*smooth((v-7)/10)*smooth(dy/13)
 return land+(track-land)*power
}
const lakes=new Map()
export function lake(seed,spine){
 if(!lakes.has(seed)){
  if(lakes.size>16)lakes.clear()
  const x=1390
  let y=-Infinity
  for(let i=x-42;i<=x+42;i++)y=Math.max(y,spine(seed,i)+offset(seed,i))
  lakes.set(seed,{x,y:y+44})
 }
 return lakes.get(seed)
}
export function shore(seed,spine,x,y){
 if(x<1340||x>1440)return 100
 const c=lake(seed,spine),u=x-c.x,v=y-c.y
 return Math.hypot(u*.71,v)-25+1.3*Math.sin(u*.24+v*.17)
}
export function basin(seed,spine,x,y,z,level){
 const d=shore(seed,spine,x,y)
 if(d>15){
  if(x>1340&&x<1440&&y<lake(seed,spine).y&&y>spine(seed,x)+offset(seed,x)+12){
   const open=smooth((45-Math.abs(x-1390))/19)*smooth((y-spine(seed,x)-offset(seed,x)-12)/12)
   return z+(level-z)*open
  }
  return z
 }
 return level+(z-level)*smooth((d-3)/12)
}
export function stops(seed,spine){
 const stops=[]
 for(const [a,b,x,name,place] of loops){
  for(const [u,title] of [[a,name],[(a+x)/2,'Climb to '+place],[x,place],[(x+b)/2,'Downhill run'],[b,'Rejoin highway']]){
   stops.push({x:u,y:spine(seed,u)+offset(seed,u),id:'wild'+stops.length,name:title,radius:15,rest:x===1060&&u===x})
  }
 }
 return stops
}

const paths=[1112,2130]
function hike(seed,spine,base,t){
 const x=base+5*Math.sin(t*6.283)
 return [x,spine(seed,x)+t*offset(seed,x)]
}
export function populate(seed,b,spine,add){
 const {x,y,i}=b
 const line=u=>spine(seed,u)+offset(seed,u)
 if(i>=24&&i<30)b.snow=true
 for(const base of paths){
  if(base<x-9||base>x+57)continue
  const pts=Array.from({length:25},(_,k)=>{
   const [u,v]=hike(seed,spine,base,k/24)
   return [u-x,v-y]
  })
  if(pts.some(([u,v])=>v>=-5&&v<53)){
   b.over.lines.unshift({pts,w:2.6,footpath:true})
   const [u,v]=hike(seed,spine,base,.5)
   add('trailCache',u,v,1.3,1,.9,null,1)
   for(const side of [-1,1])add('trailSign',base+side*3,line(base)-8,1.8,.3,2,null,1)
  }
 }
 const pts=[]
 for(let k=-1;k<=13;k++){
  const u=x+4*k
  if(loopAt(u)>=0)pts.push([u-x,line(u)-y])
 }
 if(pts.length>1&&pts.some(p=>p[1]>-12&&p[1]<60))b.over.lines.unshift({pts,w:8.6,gravel:true})
 // Clear the full footprint, including trees rooted just across a chunk boundary.
 b.items=b.items.filter(o=>{
  if(paths.some(base=>Math.abs(base-o.x)<8+o.w/2)&&o.y>spine(seed,o.x)&&o.y<line(o.x)+9&&o.block)return false
  if(o.x<910||o.x>2486)return true
  if(shore(seed,spine,o.x,o.y)<4)return false
  if(o.x>1382&&o.x<1398&&o.y>lake(seed,spine).y)return false
  const r=o.w*.5
  for(let u=o.x-r;u<=o.x+r+1;u+=1){
   const d=o.y-line(u)
   if(Math.abs(d)<7+o.l*.5||Math.abs(d)<23&&loops.some(l=>Math.abs(l[2]-u)<39))return false
  }
  return true
 })
 for(let k=0;k<4;k++){
  const [a,end,c]=loops[k]
  if(x>end+8||x+48<a-8)continue
  function place(type,u,v,w,l,h,mat='wood',style=0,extra={}){
   if(u<x||u>=x+48)return
   let side=line(u)+v
   if(mat)for(let z=u-w/2;z<=u+w/2+.5;z+=.5){
    const safe=6.4+l/2
    side=v>0?Math.max(side,line(z)+safe):Math.min(side,line(z)-safe)
   }
   add(type,u,side,w,l,h,mat,style,extra)
  }
  for(let u=x+3;u<x+48;u+=6){
   if(u<a||u>end||offset(seed,u)<20||paths.some(base=>Math.abs(base-u)<8))continue
   const n=mix(seed,u,41)
   if(k===2&&n%3===0)place('cactus',u,-10-n%5,.8,.8,2+n%3,null,n)
   if(k===0||k===3)place('vergeBloom',u,(n%2?1:-1)*(7+n%4),1,1,.6,null,n,{field:true})
   if(k===1&&Math.abs(u-c)>39&&n%3)place('snowpine',u,12+n%5,.9,.9,9+n%8,'wood',n)
  }
  for(let u=x+8;u<x+48;u+=16){
   if(u<a||u>end||offset(seed,u)<17)continue
   place('trailPost',u,-ROAD_EDGE,.32,.32,1.45,null,k)   // at the edge of the road the trail leaves
   if(k===0&&Math.abs(u-c)>33)place('pine',u,10,1.7,1.7,36+mix(seed,u,1)%15,'wood',i,{grove:'redwood'})
   if(k===2&&Math.abs(u-c)>37)place('butte',u,24,11,11,15+mix(seed,u,3)%25,'stone',i,{red:true,outcrop:true})
  }
  if(k===0){
   place('ridgeCafe',c,14,13,7,5,'stone')
   for(const u of [c-26,c+26])place('ridgeHouse',u,13,8,6,6,'wood',u%3)
   place('windmill',c+35,16,4,4,13,'stone',i)
  }else if(k===1){
   for(const u of [c-27,c+24])place('cabin',u,-14,8,6,6,'stone',i,{dir:1})
  }else if(k===2){
   place('headframe',c,17,8,7,16,'stone')
   for(const u of [c-30,c-15,c+18,c+30])place('ridgeHouse',u,14,8,6,6,'wood',3)
   for(const u of [c-10,c+10])place('oreCart',u,10,2.4,1.6,1.7,'metal')
  }else{
   place('beacon',c,15,6,6,24,'stone')
   place('ridgeHouse',c+21,14,8,6,6,'wood',2)
   place('viewer',c,-7,.8,.8,1.7,null)
  }
 }
}

export function life(s,g,b,G,spine){
 const t=s.sky.reduce?0:g.t
 const {x,y}=lake(g.seed,spine)
 if(x>=b.x&&x<b.x+48&&y>=b.y&&y<b.y+48){
  for(let j=0;j<12;j++){
   const v=y+22+j*2,z=G(g.seed,x,v),top=G(g.seed,x,v+2)
   s.box(x,v+1,(z+top)/2+.32,6.2,2.2,Math.abs(top-z)+.55,0x64c8e6)
   for(let i=-1;i<=1;i++)s.box(x+i*2,v+.48,z+.6+(top-z)*(1-(t*1.9+j*.14+i*.32+2)%1),1.67,.85,.35,0xe5ffff)
  }
  for(let i=0;i<19;i++){
   const u=x+Math.sin(i*13)*20,v=y+Math.cos(i*7)*13
   s.box(u,v,G(g.seed,u,v)+.16,1.7+.8*Math.sin(i+t),.19,.12,0x8ee9f4)
  }
 }
 for(const o of b.items){
  const {x:u,y:v,type}=o
  if(type==='trailCache'){
   const phase=.5+.36*Math.sin(t*.22)
   const [hx,hy]=hike(g.seed,spine,u,phase)
   s.person(g,hx,hy,t*.14,5,Math.cos(t*.22),1)
   for(let j=0;j<3;j++){
    const a=u+10+j*2.8,v1=v+3*Math.sin(t*.42+j),z=G(g.seed,a,v1),lift=.21*Math.sin(t*1.4+j)
    s.box(a,v1,z+.92,.63,1.48,.67,0xb46d36)
    s.box(a,v1+.74,z+1.4+lift,.48,.73,.59,0xd99561)
    for(const d of [-1,1]){
     s.box(a+d*.18,v1+.64,z+1.83+lift,.14,.16,.34,0x724230)
     for(const f of [-1,1])s.box(a+d*.21,v1+f*.52+Math.sin(t*3+j)*.12*f*d,z+.34,.14,.15,.74,0x633e2a)
    }
   }
  }
  if(type==='ridgeCafe'){
   for(let i=0;i<4;i++)s.person(g,u-4+i*2,v-5+Math.sin(t+i)*.45,t*.13+i,i+3,.45)
  }
  if(type==='beacon'){
   for(const side of [-1,1])for(let i=0;i<3;i++){
    const a=t*.6+i*.24+side*2,u1=u+Math.cos(a)*17,v1=v+Math.sin(a)*15
    for(const j of [-1,1])s.box(u1+j*.49,v1,G(g.seed,u,v)+18+i+Math.sin(a*5)*.5,1.1,.32,.16,0xfff1d6,j*.28)
   }
  }
 }
}

// Shared geometry for the isometric renderer and the static 3D chunk batch.
export function landmark(m,o){
 const {type,w,l,style}=o,B=m.box.bind(m),cream='#ffefc9',wood='#72452e',iron='#384453'
 if(type==='trailCache'){
  B(0,0,0,1.3,1,.71,'#a25832');B(0,0,.71,1.36,1.07,.22,'#ffcf54')
  for(const j of [-1,1])B(j*.43,0,0,.12,1.1,.95,iron)
 }else if(type==='trailSign'){
  B(0,0,-.2,.21,.21,2.26,wood)
  B(0,0,1.48,2.33,.18,.78,'#1b6359')
  for(const d of [-1,1])m.text('TRAIL',0,d*.115,1.87,.55,cream,2)
 }else if(type==='trailPost'){
  B(0,0,-.34,.28,.28,1.7,wood)
  B(0,0,1,.35,.35,.35,['#89dd9b','#78eaff','#ffbc68','#fff0ac'][style])
 }else if(type==='ridgeCafe'){
  B(0,0,0,w,l,3.7,'#e6b076')
  for(const d of [-1,1]){
   for(let i=-2;i<=2;i++){
    B(i*2.42,d*3.53,i?.83:0,2.12,.13,i?2.05:2.87,i?'#31566b':iron)
    B(i*2.42,d*3.62,2.52,2.1,.09,.22,'#ffca62')
   }
   B(d*6.52,0,1,.12,5.5,1.65,'#37566a')
  }
  B(0,0,3.7,13.9,8,.55,'#bc3732')
  B(0,0,4.1,14,8.1,.16,cream)
  for(let k=-6;k<=6;k++)B(k,-4.05,3,1,1.52,.38,k%2?'#ea4539':cream)
  B(0,0,4.25,9,.44,2,'#116263')
  for(const d of [-1,1])m.text('FERN DINER',0,d*.25,5.24,1.28,cream,8)
 }else if(type==='ridgeHouse'){
  const mining=style===3
  B(0,0,0,w,l,3.6,['#d38d46','#477673','#b95a43','#925534'][style])
  for(const d of [-1,1]){
   B(d*2.2,-3.08,1,1.5,.19,1.46,mining?iron:'#ffcf6b')
   B(d*3.48,-3.76,0,.22,.28,3.1,wood)
   B(d*3.98,0,1.16,.14,1.82,1.32,'#ffda91')
   if(mining)B(d*2.2,-3.22,1.44,1.89,.11,.38,'#bd8d62')
  }
  B(0,-3.06,0,1.45,.17,2.4,iron)
  B(0,-3.56,2.92,8.6,1.9,.32,wood)
  for(let k=0;k<5;k++)B(0,0,3.6+k*.42,8.65,7-k*1.36,.48,mining?'#603b32':iron)
  B(2,1,4.5,.74,.75,1.91,'#874132')
 }else if(type==='headframe'){
  for(const dx of [-1,1])for(const dy of [-1,1]){
   B(dx*3,dy*2.55,-.5,.55,.55,14.8,wood)
   for(let i=0;i<4;i++){
    B(0,dy*2.55,3*i+2.55,6.6,.48,.42,'#ae713c')
    B(dx*3,0,3*i+2.55,.48,5.56,.42,'#ae713c')
   }
  }
  B(0,0,12,8,7,2,iron);B(0,0,14,8.62,7.4,.6,'#a35436')
  B(0,-2.9,7,7,.38,1.88,'#74332b');m.text('COPPER  09',0,-3.12,7.9,1,cream,6.6)
  B(0,0,0,4,4,4,'#332a30')
 }else if(type==='oreCart'){
  B(0,0,.35,2.4,1.6,.85,iron)
  for(let i=-1;i<=1;i++)B(i*.66,0,1.2,.69,1.22,.27+(i+1)*.14,'#bc6936')
  for(const j of [-1,1])for(const i of [-1,1])B(i*.76,j*.72,0,.53,.23,.53,'#241f26')
 }else if(type==='beacon'){
  for(let i=0;i<5;i++){
   const w=6-i*.7
   B(0,0,i*4,w,w,4,i%2?'#cc4937':'#fff1cf')
   for(const d of [-1,1])B(0,d*w*.5,i*4+1,.66,.13,1.44,iron)
  }
  B(0,0,20,5.5,5.5,.52,iron);B(0,0,20.52,3.4,3.4,2.62,'#ffcd65')
  for(const i of [-1,1])for(const j of [-1,1])B(i*1.7,j*1.7,20.45,.23,.23,2.85,iron)
  B(0,0,23,4.56,4.56,.65,'#b73528');B(0,0,23.65,2.95,2.95,.7,'#982e29')
 }else return false
 return true
}
