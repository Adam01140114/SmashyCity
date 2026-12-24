// Only the character module's static mesh declarations need a renderer.
import assert from 'node:assert/strict'
class Shape {scale(){}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {Getaway}=await import('../city/game.js')
import {generate} from '../city/world.js'
import {crowds} from '../city/curb.js'
import {logical,project} from '../city/alignment.js'
import {lanes} from '../city/motorists.js'
const {carNear}=await import('../city/walker.js')
const models=new Set(),paints=new Set(),types=new Set()
let total=0,lots=0,people=0,tags=0
for(let seed=1;seed<=16;seed++)for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++){
 const b=generate(seed,i,j)
 if(!['Old town','Orchards','Sunset Strip','Downtown'].includes(b.zone))continue
 for(const o of b.items){
  types.add(o.type)
  if(o.tag)tags++
  if(o.type!=='curbCar')continue
  const [x,y]=b.aligned?logical(seed,o.x,o.y):[o.x,o.y]
  const u=x-b.x,v=y-b.y,off=Math.min(u,48-u,v,48-v)
  assert(off>5.28&&off<5.72)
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
console.log({lots,total,people,tags})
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
for(const [seed,i,j] of [[413,-6,-1],[42,-3,2]]){
 const sim=new Getaway(()=>{},{seed,mode:'Cruise',density:1})
 const p=sim.p,b=generate(seed,i,j)
 assert.equal(b.zone,'Orchards')
 sim.cars=[p];sim.world.stream(b.x,b.y);sim.hour=17;sim.t=5
 sim.inView=(x,y)=>Math.hypot(x-p.x,y-p.y)<48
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
 console.log('Orchards',seed,'longest gap',longest/10)
 assert(longest<70)
}
