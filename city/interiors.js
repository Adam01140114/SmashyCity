// WHAT MOVES INSIDE A BUILDING. inside.js builds the rooms, the stairs, the shaft and the windows -
// everything that stands still, baked into the chunk's mesh once. A chunk mesh is never rebuilt per
// frame (see AUDIT.md, "What a chunk mesh can and cannot do"), so anything that MOVES has to be drawn
// here instead, every frame, the way the street's crowds and flags are:
//
//   - the lift: a cab with two doors, which closes them, travels, and opens them at the floor you
//     chose, carrying you with it. Pressing E in the cab picks the next floor; it leaves a moment
//     after you stop pressing.
//   - the people: walking between the rooms, waiting at the lift, riding in it. The still ones at the
//     counters are furniture (inside.js standing()); these are the ones who go somewhere.
//   - the doors, inside and out: the way into a building is a door you can see in its wall, and it
//     opens as you walk up to it.
//
// The stairs are real geometry and need nothing here except the one thing a staircase between two
// separately-built floors does need: when you climb past the half landing, the floor above is built
// and you are now in it (floorStep).
import {build,floorAt,floorsOf,doorway,LEVEL,ENTER} from './inside.js'
import {ground} from './terrain.js'

const SPEED=3.4,DOORTIME=1.15,DWELL=1.4
const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0}
const clamp=(v,a,b)=>v<a?a:v>b?b:v
export const floorName=n=>n?'Floor '+n:'Lobby'

// ---------------------------------------------------------------- the lift
// one per tower, remembered on the world so it is where you left it when you come back
export function liftFor(g,o,top){
 const m=g.world.lifts||(g.world.lifts=new Map)
 let L=m.get(o.id)
 if(!L){L={o,top,at:0,level:0,target:0,state:'open',door:1,t:0,hold:0};m.set(o.id,L)}
 L.top=top
 return L
}
const cabAt=(g,L)=>floorAt(g.world.seed,L.o,0)+L.at*LEVEL
// is this walker standing in the cab? (in its footprint, and at its floor)
function aboard(g,w,rec,L){
 const s=rec.shaft;if(!s)return false
 const A=w.z+(w.G??ground(g.world.seed,w.x,w.y))
 return Math.abs(w.x-s.x)<s.w/2+.1&&Math.abs(w.y-s.y)<s.l/2+.1&&Math.abs(A-cabAt(g,L))<1.4
}
// E at the lift: in the cab it picks the next floor, outside it calls the cab to you
export function liftUse(g,q,rec){
 const w=q.walker,{o,level,top}=rec.tower,L=liftFor(g,o,top)
 if(aboard(g,w,rec,L)&&L.state==='open'){
  L.target=(L.target+1)%(top+1)
  L.hold=g.t+DWELL
  g.emit('local',{text:'Lift · '+floorName(L.target)+(L.target===L.level?' (you are here)':''),point:null})
  return
 }
 if(L.level!==level||L.state!=='open'){
  L.target=level;L.hold=0
  g.emit('local',{text:'Lift called to '+floorName(level),point:null})
 }else g.emit('local',{text:'Step in and '+(document.body.classList.contains('touch')?'tap':'press E')+' to pick a floor',point:null})
}
// one tick of every lift that is doing something, carrying whoever is standing in it
function liftStep(g,h){
 const m=g.world.lifts;if(!m)return
 for(const L of m.values()){
  if(L.state==='open'){
   if(L.target===L.level||g.t<L.hold){L.riding=null;continue}
   // WHO IS IN THE LIFT IS DECIDED WHEN THE DOORS SHUT, and not again until they open. Asking "are
   // they standing where the cab is?" every frame looks equivalent and is not: build a floor the
   // first time somebody rides past it and that frame takes long enough for the cab to move further
   // than the test's tolerance, and the lift leaves without the person inside it.
   L.riding=g.players.map(q=>q.walker).filter(w=>w&&w.inside?.tower?.o.id===L.o.id&&w.inside.shaft&&aboard(g,w,w.inside,L))
   L.state='closing'
   build(g.world,L.o,L.target)        // (while the doors are closing, not while you are travelling)
  }
  const riders=L.riding||[]
  if(L.state==='closing'){
   L.door=Math.max(0,L.door-h/DOORTIME)
   if(L.door<=0)L.state='move'
  }else if(L.state==='move'){
   const to=L.target,d=to-L.at,step=SPEED*h/LEVEL
   L.at=Math.abs(d)<=step?to:L.at+Math.sign(d)*step
   if(L.at===to){L.level=to;L.state='opening'}
  }else if(L.state==='opening'){
   L.door=Math.min(1,L.door+h/DOORTIME)
   if(L.door>=1){
    L.state='open'
    for(const w of riders){
     const r2=build(g.world,L.o,L.level)
     if(r2)w.inside=r2
    }
    L.riding=null
    if(riders.length)g.emit('local',{text:floorName(L.level),point:null})
   }
  }
  // whoever is in the cab goes where the cab goes, and cannot step out through shut doors
  if(L.state!=='open')for(const w of riders){
   const s=w.inside.shaft,A=cabAt(g,L)
   w.x=clamp(w.x,s.x-s.w/2+.5,s.x+s.w/2-.5)
   w.y=clamp(w.y,s.y-s.l/2+.5,s.y+s.l/2-.5)
   w.G=ground(g.world.seed,w.x,w.y)
   w.z=w.floor=A-w.G;w.vz=0;w.deck=null
  }
 }
}
// THE CAB'S FLOOR, and the hole where it is not. The cab is drawn, not built, so the floor under your
// feet in it has to be put there: inside the shaft at the cab's height you stand on the cab. And the
// shaft is a hole - walk into it with the cab somewhere else and you would fall the height of the
// building, so you are stopped at the doors instead, which is what a shut landing door would do.
function shaftStep(g){
 for(const q of g.players){
  const w=q.walker,rec=w?.inside
  if(!rec?.shaft||!rec.tower)continue
  const s=rec.shaft,L=liftFor(g,rec.tower.o,rec.tower.top)
  if(L.riding?.includes(w))continue
  if(Math.abs(w.x-s.x)>s.w/2||w.y<s.y-s.l/2||w.y>s.y+s.l/2)continue
  const G=w.G??ground(g.world.seed,w.x,w.y),A=w.z+G,cab=cabAt(g,L)
  if(Math.abs(A-cab)<1.8){
   const fl=cab-G
   w.floor=fl;w.deck=null
   if(w.z<fl){w.z=fl;w.vz=Math.max(0,w.vz)}
  }else{
   w.y=s.y-s.l/2-.9
   w.G=ground(g.world.seed,w.x,w.y)
   w.z=w.floor=rec.FA-w.G;w.vz=0;w.deck=null
  }
 }
}

// ---------------------------------------------------------------- the stairs between two floors
// You climbed. Which floor are you on now? Build it if nobody has been there, and put you in it.
function floorStep(g){
 for(const q of g.players){
  const w=q.walker;if(!w?.inside?.tower)continue
  const {o,level,top}=w.inside.tower
  if(g.world.lifts?.get(o.id)?.riding?.includes(w))continue        // the lift decides, on arrival
  const base=floorAt(g.world.seed,o,0),A=w.z+(w.G??ground(g.world.seed,w.x,w.y))
  const lv=clamp(Math.round((A-base)/LEVEL),0,top)
  if(lv!==level){const r2=build(g.world,o,lv);if(r2)w.inside=r2}
  // the flight you are standing on has to lead somewhere, so the floor above is built before you
  // get to the top of it - and the one below, so you can walk back down
  for(const n of [lv+1,lv-1])if(n>=0&&n<=top)build(g.world,o,n)
 }
}

// every tick: the lifts, and which floor of a tower anybody on the stairs has reached
export function insideStep(g){
 // NO WORLD, NO INSIDES. Every step below reads g.world - for the lift map, the seed, the ground
 // under a walker. living.js lifeStep() calls this on every tick, and lifeStep is the entry point
 // several checks drive with a hand-built g that has no world in it (there is nothing inside a
 // building to step when there are no buildings). Before this guard, adding insideStep to lifeStep
 // made tools/careers.mjs die on "Cannot read properties of undefined (reading 'lifts')" - a crash
 // in game code reached from a stub, not a bug a player could hit, but a crash all the same.
 if(!g.world)return
 const prev=g._insideT??g.t,h=clamp(g.t-prev,0,.1)
 g._insideT=g.t
 if(h>0)liftStep(g,h)
 shaftStep(g)
 floorStep(g)
}

// ---------------------------------------------------------------- drawn every frame
// a cubey person walking a loop of points: where they are now, and which way they are facing
function onRoute(pts,u){
 let total=0;const seg=[]
 for(let k=0;k<pts.length;k++){const a=pts[k],b=pts[(k+1)%pts.length],d=Math.hypot(b[0]-a[0],b[1]-a[1]);seg.push(d);total+=d}
 let d=u*total
 for(let k=0;k<seg.length;k++){
  if(d<=seg[k]||k===seg.length-1){
   const a=pts[k],b=pts[(k+1)%pts.length],f=seg[k]?clamp(d/seg[k],0,1):0
   return {x:a[0]+(b[0]-a[0])*f,y:a[1]+(b[1]-a[1])*f,dx:b[0]-a[0],dy:b[1]-a[1]}
  }
  d-=seg[k]
 }
 return {x:pts[0][0],y:pts[0][1],dx:1,dy:0}
}
// the people with somewhere to be on this floor: between the rooms, by way of the doorways
function crowd(s,g,rec,A){
 const rooms=rec.rooms,links=rec.links
 if(!rooms.length)return
 const key=rec.o.id+':'+(rec.tower?rec.tower.level:0)
 const n=rec.kind==='tower'?(rec.tower.level?4:5):rec.kind==='tomb'||rec.kind==='haunted'?0:3
 for(let k=0;k<n;k++){
  const h=hash(key+'walk'+k)
  const a=rooms[h%rooms.length],b=rooms[(h>>>4)%rooms.length]
  const mid=links.length?links[(h>>>8)%links.length]:null
  const ca=[(a.x0+a.x1)/2+((h>>>11)%7-3)*.7,(a.y0+a.y1)/2+((h>>>14)%7-3)*.7]
  const cb=[(b.x0+b.x1)/2+((h>>>17)%7-3)*.7,(b.y0+b.y1)/2+((h>>>20)%5-2)*.7]
  const pts=mid?[ca,[mid.x,mid.y],cb,[mid.x,mid.y]]:[ca,cb]
  const u=((g.t*.035+(h%1000)/1000)%1)
  const p=onRoute(pts,u)
  const axis=Math.abs(p.dy)>Math.abs(p.dx)?1:0
  const pace=Math.sign(axis?p.dy:p.dx)||1
  s.person(g,p.x,p.y,g.t*.42+k,h>>>3,pace,axis,A-ground(g.world.seed,p.x,p.y),0,true)
 }
}
// the lift: its cab wherever it is in the shaft, the doors on the cab and on this landing, and the
// row of lights over them that says which floor it is at
function liftArt(s,g,rec,A){
 const sh=rec.shaft;if(!sh)return
 const {o,level,top}=rec.tower,L=liftFor(g,o,top)
 const cz=cabAt(g,L),gap=sh.door/2*L.door
 const near=Math.abs(cz-A)<LEVEL*1.1
 const iw=sh.w-.36,il=sh.l-.3
 if(near){
  // the cab: floor, back and sides, ceiling and the light in it
  s.box(sh.x,sh.y,cz-.09,iw,il,.18,0x6f7682)
  s.box(sh.x,sh.y+il/2-.06,cz+1.2,iw,.12,2.4,0xd7dde4)
  for(const d of [-1,1])s.box(sh.x+d*(iw/2-.06),sh.y,cz+1.2,.12,il,2.4,0xc9d0d8)
  s.box(sh.x,sh.y,cz+2.46,iw,il,.16,0x9aa3ad)
  s.box(sh.x,sh.y,cz+2.3,1.5,.9,.1,0xfff3c8)
  // the panel of buttons, with the floor you are going to lit
  s.box(sh.x+iw/2-.16,sh.y-il/2+.5,cz+1.3,.1,.34,1.1,0x50565f)
  for(let k=0;k<=Math.min(top,7);k++)
   s.box(sh.x+iw/2-.23,sh.y-il/2+.5,cz+.92+k*.13,.05,.1,.09,k===L.target?0xffd23f:0x2c3038)
  // the cab's own two doors, sliding apart
  for(const d of [-1,1])s.box(sh.x+d*(sh.door/4+gap/2),sh.y-sh.l/2+.2,cz+1.25,sh.door/2-.02,.12,2.5,0xdfe6ec)
 }
 // the landing doors on THIS floor - open only while the cab is here with its doors open
 const here=Math.abs(cz-A)<.4,g2=here?gap:0
 for(const d of [-1,1])s.box(sh.x+d*(sh.door/4+g2/2),sh.front-.02,A+1.25,sh.door/2-.02,.14,2.5,0xb9c0c8)
 // the indicator over the doors: one light per floor, the one it is at lit
 for(let k=0;k<=Math.min(top,9);k++)
  s.box(sh.x-sh.door/2+.18+k*(sh.door-.36)/Math.max(1,Math.min(top,9)),sh.front-.18,A+2.74,.13,.08,.13,
   k===L.level?(L.state==='move'?0xff9a3c:0x5ef08a):0x343a44)
}
// A BUILDING'S FRONT DOOR, out on the street where you actually go in - the leaves slide apart as you
// walk up to them.
//
// IT DRAWS A DOOR OVER A DOOR NO LONGER. This used to put a 3.4 m shop-glass doorway, its step and
// its lintel on EVERY enterable building, at GROUND level, every frame - so a house with a 1.32 m
// front door painted .42 m up its own plinth got a second door, two and a half times as wide and a
// third of a metre lower, standing in front of the real one. Two doors, two steps, neither of them
// where the other was.
//
// So: the model's own door is the door, and the only buildings drawn here are the ones whose model
// deliberately leaves the opening EMPTY for leaves that move (inside.js DOORS, `glass` - the shop and
// the diner, where the shopfront's middle bay is a gap). The size and the height come from that same
// table, and the height it is drawn at is inside.js doorway(), which is where the model stands - not
// the ground in front of it, which on a slope is a different number again.
function doorArt(s,g,focus){
 const seed=g.world.seed
 for(const o of g.world.near(focus.x,focus.y,1)){
  if(o.gone||!o.block||!ENTER[o.type]||o.type==='roofdoor'||o.inner)continue
  if(Math.hypot(o.x-focus.x,o.y-focus.y)>46)continue
  const d0=doorway(seed,o);if(!d0.glass)continue
  const p={x:d0.x,y:d0.y},z=d0.z,wide=d0.w,leaf=wide/2-.06,head=d0.h
  let open=0
  for(const q of g.players){const w=q.walker;if(w&&!w.inside)open=Math.max(open,clamp((4.2-Math.hypot(w.x-p.x,w.y-p.y))/1.8,0,1))}
  const slide=leaf*.86*open
  for(const d of [-1,1])s.box(p.x+d*(wide/2+.14),p.y-.08,z,.26,.4,head+.3,0xe8eef2)   // the jambs
  s.box(p.x,p.y-.08,z+head+.3,wide+.62,.4,.24,0xe8eef2)                               // the lintel
  s.box(p.x,p.y-.1,z+head+.54,wide+.4,.3,.12,o.shop?.color?0xffffff:0x2f6fd0)         // the band over it
  for(const d of [-1,1]){
   s.box(p.x+d*(leaf/2+slide),p.y-.12,z,leaf,.16,head,0xdfe6ec)                       // a leaf
   s.box(p.x+d*(leaf/2+slide),p.y-.21,z+.42,leaf-.26,.05,head-.78,0x9fd0e8)           // its glass
   s.box(p.x+d*(leaf/2+slide)-d*.04,p.y-.26,z+.94,.1,.07,.62,0xd8dde2)                // its pull handle
  }
 }
}
// everything inside a building that moves - called once a frame from living.js transit()
export function insideArt(s,g,focus){
 if(!g.players)return
 const seen=new Set()
 for(const q of g.players){
  const w=q.walker,rec=w&&w.inside
  if(!rec||seen.has(rec))continue
  seen.add(rec)
  const A=rec.FA
  crowd(s,g,rec,A)
  if(rec.tower)liftArt(s,g,rec,A)
 }
 if(!seen.size)doorArt(s,g,focus)
}
