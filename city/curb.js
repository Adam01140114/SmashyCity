import {signal,light} from './roads.js'
import {ground} from './terrain.js'
import {openAt} from './shops.js'
import {mix,tutorial} from './region.js'
import {project} from './alignment.js'
import {median} from './network.js'
import {MEDIAN} from './roads.js'
import {autos,rng} from './physics.js'
import {overAt,overlays} from './roads.js'
import {course} from './midnight.js'
import {route} from './underground.js'
import {cityDirectory} from './world.js'

const occupancy={'Old town':.82,Downtown:.78,'Sunset Strip':.72,'Freight yards':.45,'The Heights':.55,Orchards:.27,'Pine forest':.14,'Bluewater Bay':.5,'West End':.72}
const paint=['#f1f0e8','#c0c7d0','#425063','#932e40','#325e72','#273044','#dcac48','#8dc4be','#e66645','#627856','#616074','#f6f0d8']
const city=['mini','sedan','sport','estate','finch','bolt','sedan','taxi','van']
const country=['pickup','estate','summit','mini','van','sedan','pickup']
const pick=(r,list)=>list[Math.floor(r()*list.length)]
const free=(b,x,y,w,l,pad)=>!b.items.some(o=>!o.gone&&Math.abs(x-o.x)<(w+(o.type==='vehicle'?5.4:o.w))/2+pad&&Math.abs(y-o.y)<(l+(o.type==='vehicle'?6:o.l))/2+pad)
const at=(seed,b,u,v)=>b.aligned?project(seed,b.x+u,b.y+v):[b.x+u,b.y+v]

// THE MIDDLE OF A ROAD IS NOT ALWAYS SPARE.
//
// A divider is a wall down the centre line, and the game lays its own set pieces down centre lines too:
// the five city stops (world.js cityDirectory - Lantern Alley is DRIVEN down the middle of its chunk and
// out over the road at each end, metro.js) and the night routes (midnight.js course, underground.js
// route), which are polylines along the grid and whose rival cars run 1.55 m off the middle - inside a
// bed that is BED/2 either side of it. A hedge planted there is a wall across a way the game itself
// tells the player to drive, which is what tools/metro.mjs, tools/midnight.mjs and tools/underground.mjs
// were all reporting: the same shrub, from here, on three different ways.
//
// This is settled per CHUNK rather than per bed, and that is the whole point. The mask has to be a pure
// function of the two chunks either side of a road, or one of them paints half a kerbed strip and leaves
// the rest to a neighbour that has decided differently (see the note at the top of curbside). So a chunk
// a way runs through loses the divider on all four of its edges and goes back to being an ordinary
// four-lane road - the same all-or-nothing an avenue crossing gets, for the same reason.
//
// The chunk a way passes through is the ONLY one that has to be named, and it is worth knowing why,
// because the obvious belt-and-braces version is dead weight. A road belongs to the two chunks either
// side of it and needs open() to be true of BOTH, so reserving either one turns it off - and reserving
// a chunk turns off all four of its edges. A margin round each sample, reserving the neighbours too,
// therefore only reaches roads one chunk further out, where no bed can be within a divider's width of
// the way. It was written that way first; collapsing the margin to zero left all three checks green,
// which is the definition of a line nothing is testing, so it came out.
//
// A way is walked a bed at a time, which cannot step over a chunk, so no chunk a way crosses is missed.
const BED=1.7
const wayCache=new Map()
function wayChunks(seed){
 let set=wayCache.get(seed)
 if(set)return set
 set=new Set()
 const mark=(x,y)=>set.add(Math.floor(x/48)+','+Math.floor(y/48))
 const walk=pts=>{
  for(let k=1;k<pts.length;k++){
   const [x,y]=pts[k-1],[u,v]=pts[k],n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)/BED))
   for(let s=0;s<=n;s++)mark(x+(u-x)*s/n,y+(v-y)*s/n)
  }
 }
 for(const stage of [0,1])walk(course(seed,stage).gates)
 for(let id=0;id<3;id++)walk(route(seed,id).path)
 for(const p of cityDirectory(seed))set.add(p.i+','+p.j)
 if(wayCache.size>=32)wayCache.clear()
 wayCache.set(seed,set)
 return set
}

// Each parcel owns only its side of each road. Work in street coordinates,
// then use the local tangent so cars follow bends without entering a lane.
export function curbside(seed,b){
 // THE PLANTED DIVIDER down the middle of some roads - Robert: "with an occasional nature divider like
 // bushes or flowers or smthn". Which roads have one is network.js median(), a pure function of the road,
 // so the two chunks either side of a road always agree and so does the traffic driving down it.
 //
 // The mask is worked out for all four of this chunk's edges FIRST, before any of the reasons a chunk
 // might not get parked cars, because the ground painting (city/ground.js, city/roads.js laneMarks) reads
 // it and the chunk across the road paints the other half of the same strip. A chunk that bailed out
 // early here would paint half a divider and leave the other half to its neighbour.
 //
 // A road with a crescent, an avenue or a cul-de-sac running into it is NOT divided, and the test is a
 // pure function of the two chunks either side so both of them reach the same answer. This is the whole
 // reason the rule is here rather than "plant it and skip the beds that do not fit": skipping leaves a
 // 13.6 m hole where the overlay crosses, and a divider with a car-sized hole in it is a worse thing
 // than a road with no divider. tools/lanes.mjs measures the widest hole in the world and fails on one
 // a vehicle could fit through.
 // ...nor on a chunk one of the game's own ways runs through - see wayChunks above.
 const ways=wayChunks(seed)
 const open=(i,j)=>!overlays(seed,i,j)&&!ways.has(i+','+j)
 const divided=[0,1,2,3].map(side=>side<2
  ?median(seed,b.i+side,b.j,true)&&open(b.i+side-1,b.j)&&open(b.i+side,b.j)
  :median(seed,b.i,b.j+side-2,false)&&open(b.i,b.j+side-3)&&open(b.i,b.j+side-2))
 // (the painter walks its sides in the order south, east, north, west; the loop below in west, east,
 //  south, north - hence the shuffle rather than a straight bitmask)
 // ...and nowhere a chunk has no ordinary road down its edges at all: a highway deck, a lake, a
 // breakwater, an airport, a roundabout, a block the boulevard planner merged, the tutorial streets.
 const roadless=!!(b.hw||b.hw2||b.bw||b.lake||b.apt||b.coast||b.merge||b.secret||b.site||b.trail||b.vines||
  b.over?.rb?.length||tutorial(b.i,b.j))
 b.median=roadless?0:(divided[2]?1:0)|(divided[1]?2:0)|(divided[3]?4:0)|(divided[0]?8:0)
 if(!roadless)b.median&=~planting(seed,b,divided)
 const rate=b.neighborhood?.58:occupancy[b.zone]
 if(!rate||['alley','parkade','gas','construction','racetrack','skyscraper'].includes(b.landmark)||tutorial(b.i,b.j)||b.hw||b.hw2||b.bw||b.lake||b.merge||b.secret||b.site||b.trail||b.vines||b.over?.rb?.length)return
 const r=rng(mix(seed^0x5eed,b.i,b.j))
 for(let side=0;side<4;side++){
  const vertical=side<2,far=side%2
  if(b.coast&&!vertical)continue
  // No kerb parking on a divided road: its kerb lane sits 5.23 m out and a parked car's flank is at
  // 4.32, so one would be stood in the moving lane rather than beside it.
  if(divided[side])continue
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

// The divider itself: a line of bushes down the middle of the road, with flowers between them, standing
// in the strip the ground paints under them (city/roads.js laneMarks).
//
// It has to BLOCK - the whole point of a divider is that you cannot cross it - so the bushes are set
// 2.55 m apart, which is closer than any vehicle is wide: there is no gap to thread. They are 'stone'
// rather than 'leaves' because a divider you can smash through in a hatchback is a painted line with
// twigs on it, and because world.clear() - which is how the traffic decides whether a path exists -
// only counts stone and metal.
//
// AND IT HAS TO OPEN AT THE JUNCTIONS, or nothing could ever turn. The run is 8.7 to 39.3 m along the
// chunk, exactly the span the markings use, which leaves 17.4 m of open middle at every crossroads.
//
// Only the chunk's west and south edges are planted, so each stretch of road is planted once: the road
// along a chunk's east edge is the west edge of the chunk beyond it.
const PLANT=[8.7,39.3], STEP=2.3
// It returns the edges it could NOT plant, and the caller takes those off the chunk's painted mask. ALL
// OR NOTHING down one edge is the point: a bed that cannot go down because a guard post or an avenue is
// standing there leaves a 3.4 m hole, which is a gap a car drives straight through, so the stretch is
// abandoned instead and the road is left as an ordinary one. tools/lanes.mjs measures the widest hole in
// the world and fails on any a vehicle could fit through, which is how the first version was caught
// putting a 13.6 m opening in a mountain road.
function planting(seed,b,divided){
 const at=(u,v)=>b.aligned?project(seed,b.x+u,b.y+v):[b.x+u,b.y+v]
 let failed=0
 for(const [side,vertical,bit] of [[0,true,8],[2,false,1]]){
  if(!divided[side])continue
  // STEP is a distance ON THE GROUND, not along the chunk's own ruler. Where the street lattice bends a
  // road (city/alignment.js project), stepping by t stretched the beds to 1.43 m apart - and the
  // narrowest thing in the game is a 0.86 m motorbike, so that was a hole somebody could ride through.
  const beds=[]
  let n=0,ok=true,last=null
  for(let t=PLANT[0]+STEP*.5;t<PLANT[1];t+=.05){
   const u=vertical?0:t,v=vertical?t:0
   const [x,y]=at(u,v)
   if(last&&Math.hypot(x-last[0],y-last[1])<STEP)continue
   if(b.over&&overAt(b.over,u,v,3)){ok=false;break}  // an avenue or a crescent crosses here
   if(!free(b,x,y,BED,BED,.1)){ok=false;break}
   beds.push({x,y,n,t});last=[x,y];n++
  }
  if(!ok){failed|=bit;continue}
  for(const {x,y,n,t} of beds){
   b.items.push({type:'shrub',owner:b.id,id:b.id+'/med'+b.items.length,x,y,w:BED,l:BED,h:1.2,
    block:true,mat:'stone',style:n%4})
   // A bed of flowers between every third pair of bushes, so the strip reads as planting and not as a
   // hedge. Only on the east-west ones: vergeBloom spreads 1.5 m along its own x and 0.7 across, which
   // lies along an east-west road and sticks out of a north-south one into the traffic. It draws
   // without posing itself and models.js is not this task's file to change.
   if(vertical||n%3!==1)continue
   const [fx,fy]=at(t+STEP*.5,0)
   if(free(b,fx,fy,.5,.5,.02))
    b.items.push({type:'vergeBloom',owner:b.id,id:b.id+'/mef'+b.items.length,x:fx,y:fy,w:.5,l:.5,h:.5,
     block:false,style:n%5,field:true})
  }
 }
 return failed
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
