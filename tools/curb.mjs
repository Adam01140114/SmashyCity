// Only the character module's static mesh declarations need a renderer.
import assert from 'node:assert/strict'
class Shape {scale(){}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {Getaway}=await import('../city/game.js')
import {generate,World} from '../city/world.js'
import {crowds} from '../city/curb.js'
import {logical,project} from '../city/alignment.js'
import {lanes} from '../city/motorists.js'
import {TERRAIN} from '../city/terrain.js'
const {carNear}=await import('../city/walker.js')
const models=new Set(),paints=new Set(),types=new Set()
let total=0,lots=0,people=0,tags=0,parked=0
for(let seed=1;seed<=16;seed++)for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++){
 const b=generate(seed,i,j)
 if(!['Old town','Orchards','Sunset Strip','Downtown'].includes(b.zone))continue
 for(const o of b.items){
  types.add(o.type)
  if(o.tag)tags++
  if(o.type!=='curbCar')continue
  const [x,y]=b.aligned?logical(seed,o.x,o.y):[o.x,o.y]
  const u=x-b.x,v=y-b.y,off=Math.min(u,48-u,v,48-v)
  // A PARKED CAR PARKS AT THE KERB, and that is a relationship, not a number. 5.28..5.72 was a
  // 13.2 m carriageway written down as its answer: it stayed green while the road widened to
  // 19.8 m and left every kerb car stranded 3.44 m short of the kerb in the open road. Ask the
  // thing that is actually true - the flank is just inside the kerb stone, and never over it.
  const flank=off+1.07
  // The outer bound is the kerb STONE's outer face, not the tarmac: the widest jitter draw has
  // always put a flank about 5 cm over the tarmac edge, at 6.6 m exactly as at 9.9, and a car
  // overhanging the kerb stone it is parked against is what parking looks like. What it may never
  // do is reach the footway beyond the stone.
  assert(flank<=TERRAIN.kerb,
   'a kerb car\'s flank is at '+flank.toFixed(2)+' against a kerb face at '+TERRAIN.kerb
   +' - it is parked up on the pavement')
  assert(TERRAIN.roadEdge-flank<.45,
   'a kerb car\'s flank is '+(TERRAIN.roadEdge-flank).toFixed(2)
   +' m short of the kerb - it is stranded in the open road, not parked at the kerb')
  parked++
  const along=Math.max(Math.min(u,48-u),Math.min(v,48-v))
  assert(along>10&&along<21)
  models.add(o.model);paints.add(o.paint)
 }
 if(b.zone!=='Old town'||b.landmark||b.hw||b.hw2)continue
 lots++;total+=b.items.filter(o=>o.type==='curbCar').length
 const s={sky:{},person(){people++}}
 crowds(s,{seed,hour:17,t:1},b,33)
}
assert(total>lots*2&&models.size>=10&&paints.size===12&&people>lots*2)
assert(tags>0&&['scraps','adboard','stall'].every(t=>types.has(t)))
console.log({lots,total,people,tags,parked})
// The start is pinned here on purpose: this is about the cars parked along a kerb, not about where
// a run begins (city/start.js).
const g=new Getaway(()=>{},{mode:'Cruise',seed:413,start:{x:0,y:-12}}),q=g.players[0]
const [o,other]=[...g.world.chunks.values()].flatMap(b=>b.items.filter(o=>o.type==='curbCar'))
q.car.v=0;g.eject(q,false)
Object.assign(q.walker,{x:o.x,y:o.y,z:0})
assert.equal(carNear(g,q.walker).source,o)
g.act(q)
assert(o.gone&&q.car.model===o.model&&q.car.paint===o.paint)
assert(!g.world.near(o.x,o.y,2).includes(o))
const count=g.cars.length
Object.assign(q.car,{x:other.x,y:other.y-1,v:12,vy:12})
g.collide(q.car,other)
assert(other.gone&&g.cars.length===count+1)
g.world.stream(900,0);g.world.stream(o.x,o.y)
assert(g.world.at(o.x,o.y).items.find(a=>a.id===o.id).gone)
// Local traffic must stay off screen and respect actual lane direction.
const [x,y]=project(g.seed,-2*48+2.7,5*48+24)
Object.assign(q.car,{x,y,a:0})
g.world.stream(x,y);g.cars=[q.car]
g.inView=()=>true
assert(!g.traffic.local(q.car))
g.inView=()=>false
for(let i=0;i<5;i++)g.traffic.local(q.car)
assert(g.cars.length>=3)
for(const a of g.cars.slice(1))assert(Math.hypot(a.x-x,a.y-y)>=53&&a.v>0)

// Replay the same path in two Orchard districts. Drive the observer on a
// fixed rail so collisions don't change the street being sampled between builds.
//
// FIND the district, never name it. This used to be two hard-coded chunks, [413,-6,-1] and [42,-3,2],
// and a change to world generation elsewhere moved seed 42's Orchards away from (-3,2): the check then
// failed saying "Old town" about a district that is still there, one chunk over (AUDIT: "a check that
// pins a PLACE stops testing when the game grows past it"). It now sweeps for the first Orchards chunk
// whose rail stays on a road for the whole 182 m, which is also the only rail worth measuring - a rail
// that leaves the street measures a field, not the traffic.
const orchard=seed=>{
 for(let i=-7;i<=7;i++)for(let j=-7;j<=7;j++){
  const b=generate(seed,i,j)
  if(b.zone!=='Orchards'||b.lake||b.landmark)continue
  const w=new World(seed)
  let ok=true
  for(let s=0;s<=182&&ok;s+=4){
   const [x,y]=project(seed,b.x+lanes(0)[1],b.y+24+s)
   if(w.surface(x,y)!=='road')ok=false
  }
  if(ok)return b
 }
 return null
}
for(const seed of [413,42]){
 const b=orchard(seed)
 assert(b,'no Orchards district on seed '+seed+' has a street that stays a street for 182 m - the rail would be measuring a field, not the traffic')
 const sim=new Getaway(()=>{},{seed,mode:'Cruise',density:1})
 const p=sim.p
 sim.cars=[p];sim.world.stream(b.x,b.y,5);sim.hour=17;sim.t=5
 sim.inView=(x,y)=>Math.hypot(x-p.x,y-p.y)<48
 // HOW MUCH WORLD IS LOADED, which this check had never set and which decided most of its answer.
 //
 // game.js streams chunks round the player to a radius of min(7, max(3, ceil(viewReach/48)+1)), and
 // viewReach is set by the RENDERER (third.js: 150 m on the flat map, 240 to 264 behind the car). There
 // is no renderer here, so viewReach was 0 and the radius was the floor of 3 chunks - 144 m. Traffic is
 // born between SPAWN_NEAR and SPAWN_FAR, 174 to 210 m out, and world.at() is a plain lookup that does
 // NOT generate on demand, so traffic.js valid() refused every one of them: the entire outer spawn ring,
 // which is where all traffic that is not local comes from, could not place a single car. Measured on
 // three rails, setting this took onStreet's placements from 2, 1 and 2 to 7, 5 and 4 and the longest
 // hole on the worst of them from 17.1 s to 10.6. Any headless measurement of how busy a street is has
 // to say how much world is loaded, or it is measuring the harness.
 sim.viewReach=240
 let gap=0,longest=0
 for(let k=0;k<13*120;k++){
  // IN A LANE, not on the line between two. Until the roads had four lanes, 2.7 m from the centre was
  // where every car drove and so it was where the observer drove. Now the lanes are at 1.65 and 4.95
  // and 2.7 is a painted line, which nothing drives down - and sampled from there the gap between cars
  // reads 7.3 s against 6.5 from the kerb lane, where the traffic actually is.
  const [x,y]=project(seed,b.x+lanes(0)[1],b.y+24+k/120*14)
  Object.assign(p,{x,y,v:14,vx:0,vy:14,a:0})
  sim.step({gas:.2})
  if(k%12||sim.t<7)continue
  const passing=sim.cars.some(a=>a.who==='traffic'&&a.v>2&&Math.hypot(a.x-x,a.y-y)<15)
  gap=passing?0:gap+1
  longest=Math.max(gap,longest)
 }
 console.log('Orchards',seed,'chunk',b.i+','+b.j,'longest gap',longest/10)
 assert(longest<70)
}
