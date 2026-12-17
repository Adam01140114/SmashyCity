import {signal,light} from './roads.js'
import {ground} from './terrain.js'
import {openAt} from './shops.js'
import {mix,tutorial} from './region.js'
import {project} from './alignment.js'
import {autos,rng} from './physics.js'
import {overAt} from './roads.js'

const occupancy={'Old town':.82,Downtown:.78,'Sunset Strip':.72,'Freight yards':.45,'The Heights':.55,Orchards:.27,'Pine forest':.14,'Bluewater Bay':.5,'West End':.72}
const paint=['#f1f0e8','#c0c7d0','#425063','#932e40','#325e72','#273044','#dcac48','#8dc4be','#e66645','#627856','#616074','#f6f0d8']
const city=['mini','sedan','sport','estate','finch','bolt','sedan','taxi','van']
const country=['pickup','estate','summit','mini','van','sedan','pickup']
const pick=(r,list)=>list[Math.floor(r()*list.length)]
const free=(b,x,y,w,l,pad)=>!b.items.some(o=>!o.gone&&Math.abs(x-o.x)<(w+(o.type==='vehicle'?5.4:o.w))/2+pad&&Math.abs(y-o.y)<(l+(o.type==='vehicle'?6:o.l))/2+pad)
const at=(seed,b,u,v)=>b.aligned?project(seed,b.x+u,b.y+v):[b.x+u,b.y+v]

// Each parcel owns only its side of each road. Work in street coordinates,
// then use the local tangent so cars follow bends without entering a lane.
export function curbside(seed,b){
 const rate=b.neighborhood?.58:occupancy[b.zone]
 if(!rate||['alley','parkade','gas','construction','racetrack','skyscraper'].includes(b.landmark)||tutorial(b.i,b.j)||b.hw||b.hw2||b.bw||b.lake||b.merge||b.secret||b.site||b.trail||b.vines||b.over?.rb?.length)return
 const r=rng(mix(seed^0x5eed,b.i,b.j))
 for(let side=0;side<4;side++){
  const vertical=side<2,far=side%2
  if(b.coast&&!vertical)continue
  const point=(t,d)=>vertical?[far?48-d:d,t]:[t,far?48-d:d]
  const busy=rate*(.64+r()*.72)
  for(let t=11.5+r()*3;t<37;t+=5.6+r()*2.25){
   if(r()>busy||Math.abs(t-24)<3.4)continue
   const d=5.39+r()*.19,[u,v]=point(t,d)
   if(b.over&&overAt(b.over,u,v,3))continue
   const [x,y]=at(seed,b,u,v),[x1,y1]=at(seed,b,...point(t+2,d))
   const model=pick(r,b.rural?country:city),p=autos[model]
   const dir=Math.atan2(x1-x,y1-y)+(vertical?far:!far)*Math.PI+(r()-.5)*.078
   const w=vertical?p.w:p.l,l=vertical?p.l:p.w
   if(!free(b,x,y,w,l,.72))continue
   b.items.push({type:'curbCar',owner:b.id,id:b.id+'/park'+b.items.length,x,y,w,l,h:1.48,block:true,mat:'stone',model,dir,paint:pick(r,paint),style:Math.floor(r()*12)})
  }
 }
 streetFurniture(seed,b)
}

// Low-poly cars are baked into the parcel mesh. The full physics model
// takes over only on contact or boarding.
export function parkedModel(m,o){
 const p=autos[o.model],w=p.w,l=p.l,c=o.paint,ink='#202534',glass='#32465a'
 const truck=o.model==='pickup',van=o.model==='van',long=van||o.model==='estate'||o.model==='summit'
 const roof=van?1.98:truck||long?1.67:o.model==='sport'?1.17:1.44
 const cabin=truck?l*.34:long?l*.74:l*.52,mid=truck?.39:-.18
 const B=m.box.bind(m)
 m.pose(o.dir)
 B(0,0,.22,w,l,.65,c)
 B(0,mid,.85,w*.88,cabin,roof-.86,glass)
 B(0,mid,roof-.06,w*.9,cabin+.03,.12,o.style===2?'#f5f3e9':c)
 B(0,mid,.86,w*.9,.13,roof-.86,c)
 if(truck)B(0,-l*.3,.87,w*.8,l*.34,.06,ink)
 if(van)B(0,-.77,.87,w*.91,1.8,1.1,c)
 if(o.model==='taxi')B(0,0,roof,.72,.32,.21,'#ffd854')
 for(const d of [-1,1]){
  B(0,d*l*.5,.29,w,.09,.16,ink)
  B(0,d*l*.51,.48,.47,.07,.17,'#f0e9cb')
  for(const j of [-1,1]){
   B(j*w*.46,d*l*.31,-.08,.25,.68,.65,ink)
   B(j*w*.47,d*l*.31,.07,.26,.37,.37,'#94a0ad')
   B(j*w*.34,d*l*.5,.61,.46,.08,.16,d>0?'#fff6cf':'#ed4249')
  }
 }
 m.pose(0)
}

// Reserve the nearest storefronts and corners before the rest of the city's
// shared instance budget is consumed. Stable offsets keep groups together.
// Keep the corners populated before spending the remaining instances on shops.
export function sidewalks(s,g,b,d){
 if(!urban(b)||b.coast||b.merge||b.lake||b.bw||d>86)return
 const h=g.hour??13,n=mix(g.seed,b.i,b.j),t=s.sky.reduce?0:g.t
 const late=h<6||h>=23
 if(late&&n%4)return
 const rush=h>=16&&h<21||h>=7&&h<10
 const spot=(u,v)=>at(g.seed,b,u,v)
 const clear=(x,y)=>free(b,x,y,.46,.46,.05)
 for(const end of [0,1]){
  const I=b.i+end,J=b.j+end
  const lit=signal(g.seed,I,J),wait=lit&&light(I,J,0,t)!=='green'
  const size=late?1:wait?4:rush?2+(n+end)%2:1+(n+end)%2
  for(let i=0;i<size;i++){
   const q=mix(n,i,end),a=8.35+(i%2)*.89,bend=8.1+Math.floor(i/2)*1.04+.15*Math.sin(t+q)
   const [x,y]=spot(end?48-a:a,end?48-bend:bend)
   if(!clear(x,y))continue
   if(!i&&lit&&!s.sky.reduce&&g.cars){
    const walk=signalWalk(g,b,I,J,end,x,y,q)
    s.person(g,walk.x,walk.y,t*.21+q%13,q,walk.pace,1)
   }else s.person(g,x,y,t*.12+q%13,q,end?.05:-.05,1)
  }
 }
 if(d>64||late)return
 // Walk the outside pavement, pausing to turn back at the junction.
 const u=(t*1.32+n%52)%52,dir=u<26?1:-1,v=11+Math.min(u,52-u)
 const lane=n%2?8.05:39.95
 let [x,y]=spot(lane,v)
 if(!clear(x,y))return
 const fear=s.person(g,x,y,t*.19,n,dir,1)
 if(n%3===0||!s.box)return
 let [dx,dy]=spot(lane+(n%2?.83:-.83),v+dir*1.17)
 if(!clear(dx,dy))return
 if(fear){x+=fear.dx;y+=fear.dy;dx+=fear.dx;dy+=fear.dy}
 const z=ground(g.seed,dx,dy),coat=n%5?0xba733e:0x453537
 const part=(a,b,h,w,l,k,c)=>s.box(dx+a,dy+dir*b,z+h,w,l,k,c)
 part(0,0,.39,.34,.67,.32,coat)
 for(const k of [-1,1]){
  for(const j of [-1,1])part(k*.105,j*.21+j*k*.09*Math.sin(t*10),.16,.1,.12,.31,coat)
  part(k*.18,.31,.59,.09,.18,.23,0x493029)
 }
 part(0,.31,.59,.34,.34,.32,coat)
 part(0,.51,.55,.22,.15,.13,0xf5dbb8)
 part(0,.61,.59,.11,.07,.09,0x24212a)
 part(.12*Math.sin(t*9),-.38,.55,.11,.19,.31,coat)
 part(0,.23,.48,.38,.11,.09,0xf23547)
 const gz=ground(g.seed,x,y)
 for(let i=0;i<10;i++){
  const f=i/10
  s.box(x+(dx-x)*f,y+(dy+dir*.23-y)*f,(gz+.78)*(1-f)+(z+.49)*f-.11*Math.sin(f*Math.PI),.09,.16,.045,0x533736)
 }
}
// Only start on a fresh green parallel to the walk, and wait a cycle
// if a turning vehicle or red-light runner still occupies the crossing.
const crossings=new WeakMap()
export function signalWalk(g,b,I,J,end,x,y,q){
 let pair=crossings.get(b)
 if(!pair){pair=[];crossings.set(b,pair)}
 const p=pair[end]??={far:false}
 const sign=end?1:-1
 const pos=k=>b.aligned?project(g.seed,I*48-sign*8.35,J*48-sign*8.1*(1-2*k)):[x,y+sign*16.2*k]
 const t=g.t
 if(p.start==null&&light(I,J,0,t)==='green'&&light(I,J,0,t+3.55)==='green'){
  const [cx,cy]=pos(.5)
  if(!g.cars.some(a=>!a.deck&&a.z<2&&Math.abs(a.y-cy)<7&&Math.abs(a.x-cx)<3.4+Math.abs(a.vx||0)*.75))p.start=t
 }
 const progress=p.start==null?0:Math.min(1,(t-p.start)/4.35)
 const [u,v]=pos(p.far?1-progress:progress)
 const pace=sign*(p.far?-1:1)*(progress>0?1.34:.04)
 if(progress===1){p.far=!p.far;p.start=null}
 return {x:u,y:v,pace}
}
const urban=b=>(occupancy[b.zone]||b.neighborhood)&&!b.secret&&!b.hw&&!b.hw2&&!b.rural
export function crowds(s,g,b,d){
 const hour=g.hour??13
 if(!urban(b)||d>96)return
 const busy=hour>=7&&hour<10||hour>=16&&hour<21
 const n=mix(g.seed,b.i,b.j),t=s.sky.reduce?0:g.t
 const group=(x,y,key,size,axis)=>{
  for(let i=0;i<size;i++){
   const q=mix(key,i,37),phase=t*(.13+.01*(q%4))+q%83
   const along=(i-(size-1)*.5)*1.02+.19*Math.sin(phase*2),across=(q%11-5)*.125
   const u=x+(axis?across:along),v=y+(axis?along:across)
   if(!free(b,u,v,.45,.45,.07))continue
   const talk=Math.max(0,Math.sin(t*2.7+(i%2)*Math.PI+key%13))
   s.person(g,u,v,phase,q,i%2?-.04:.04,axis,0,talk)
  }
 }
 for(const o of b.items){
  if(!o.gone&&!o.wreck&&openAt(o,hour)&&['shop','diner','office','stall'].includes(o.type)){
   if(!o.shop&&(hour<7||hour>=(o.type==='office'?19:22)))continue
   const q=mix(n,o.style,Math.round(o.x))
   if(o.shop&&['food','coffee','bread'].includes(o.shop.kind)){
    const size=hour>=21||hour<5?6:busy?5:3
    const side=o.shop.trim%2?1:-1
    for(let k=0;k<size;k++){
     const phase=t*.12+q%12
     const x=o.x+side*(.82+k*.86+.12*Math.sin(phase*5-k)),y=o.y-o.l/2-.89-.33*k+.11*Math.cos(phase+k)
     if(free(b,x,y,.44,.44,.04))s.person(g,x,y,phase+k,q+k,-side*.09)
    }
    continue
   }
   group(o.x+(q%2?1:-1)*1.6,o.y-o.l/2-1.1,q,(busy?4:2)+q%3,0)
  }
 }

}

function streetFurniture(seed,b){
 if(b.landmark||b.over||b.coast||b.neighborhood)return
 const r=rng(mix(seed^0x594,b.i,b.j))
 const put=(type,u,v,w,l,h,mat,style)=>{
  const [x,y]=at(seed,b,u,v)
  if(!free(b,x,y,w,l,.38))return
  const o={type,x,y,w,l,h,style,mat,block:!!mat,owner:b.id,id:b.id+'/f'+b.items.length}
  b.items.push(o)
  return o
 }
 if(!b.rural){
  for(let j=0;j<2;j++){
   const t=11+r()*26
   if(Math.abs(t-24)<3)continue
   const u=j?t:7.8,v=j?40.25:t
   if(r()<.76)put('bin',u,v,.79,.79,1.06,'plastic',j)
   if(r()<.73)put('scraps',u+1,v-1,.35,.35,.08,null,Math.floor(r()*6))
  }
  for(const o of b.items){
   if(['depot','office','shop','house'].includes(o.type)&&r()<.32){
    o.tag=1+Math.floor(r()*5)
    break
   }
  }
 }
 if((b.zone==='Orchards'||b.zone==='Old town'||b.zone==='Sunset Strip')&&r()<.58){
  for(const [u,v] of [[35,12],[13,35],[35,35],[13,12]]){
   if(put('stall',u,v,3.6,2.6,3,'wood',Math.floor(r()*4)))break
  }
 }
 if(r()<(b.rural?.14:.31)){
  for(const [u,v] of [[34,38],[14,10],[34,10],[14,38]]){
   const board=put('adboard',u,v,6.8,1,8.2,'metal',Math.floor(r()*5))
   if(board){board.w=.68;break}
  }
 }
}

const ads=[['LUNA FM','#612e90','#ff96ba'],['PIT STOP','#075562','#fdba24'],['SODA!','#c13845','#ffc998'],['COVE SURF','#225186','#44e2c2'],['ORBIT','#29334a','#ff835b']]
export function streetProp(m,o){
 if(o.type==='adboard'){
  const [txt,col,trim]=ads[o.style]
  m.box(0,0,-.6,.68,.62,6.3,'#434251')
  m.box(0,0,4.94,5.7,.46,.27,'#434251')
  m.box(0,0,5.2,6.8,.4,3,col)
  for(const z of [5.2,8])m.box(0,0,z,6.88,.45,.2,trim)
  for(const d of [-1,1]){
   m.box(d*2.5,0,6.12,.38,.45,1.14,trim)
   m.text(txt,0,d*.245,6.72,.82,'#fff4cd',4.38)
  }
  return true
 }
 if(o.type==='scraps'){
  for(let k=0;k<4;k++)m.box(Math.sin(k*4+o.style)*.42,k*.21,.035,.15+k*.024,.12,k===1?.19:.03,k===1?'#ea5d4f':'#f5e6c8')
  return true
 }
 if(o.tag&&!o.wreck){
  // A small pixel-art mural on the blank side wall.
  const x=(o.tag%2?1:-1)*(o.w/2+.045),ink=ads[o.tag-1][2]
  for(let k=-3;k<=3;k++){
   const z=.75+Math.sin(o.tag+k*2.4)*.33
   m.box(x,k*.49,z,.12,.54,1.21,'#363049')
   m.box(x,k*.49,z+.15,.14,.42,.9,ink)
   if(k%2)m.box(x,k*.49,z+.85,.16,.31,.12,'#fff3d2')
  }
 }
 return false
}
