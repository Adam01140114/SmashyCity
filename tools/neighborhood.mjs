import assert from 'node:assert/strict'
import {World} from '../city/world.js'
import {car} from '../city/physics.js'
import {Traffic} from '../city/traffic.js'
import {initLife,useStop,lifeStep,lifeHint} from '../city/living.js'
import {incidentStep,incidentArt,counter,blockLife} from '../city/neighborhood.js'
import {ground} from '../city/terrain.js'
const kinds=new Set(),services=new Set()
let total=0
const s={box(...v){assert(v.every(Number.isFinite))},person(){}}
for(let seed=1;seed<=32;seed++){
 const world=new World(seed),p=car(0,'player','sport',0,0)
 const g={world,p,seed,t:5,coins:0,players:[{car:p}],cars:[p],emit(){},award(){},healed(){}}
 g.traffic=Object.assign(Object.create(Traffic.prototype),{g,r:()=>.5,id:0,failed:0,approved:0})
 initLife(g)
 for(const b of world.chunks.values()){
  blockLife(s,g,b,ground,seed,20)
  for(const o of b.items){
   const service=counter(o)
   if(!service)continue
   services.add(service[0])
   assert(!counter({...o,wreck:true}))
   assert(!counter({...o,gone:true}))
  }
 }
 for(let i=0;i<12;i++){
  Object.assign(p,{a:i*Math.PI/2,x:0,y:0,v:0})
  g.cars=[p];g.t+=12
  incidentStep(g)
  const e=g.life.incident
  if(!e)continue
  total++;kinds.add(e.kind)
  assert(Math.hypot(e.x,e.y)>=75)
  assert(e.car.parked)
  if(e.kind===1)assert(e.van.parked)
  incidentArt(s,g,ground)
  if(i<3){
   g.t+=44;incidentStep(g);assert(!e.car.parked&&!g.life.incident)
   continue
  }
  Object.assign(p,{x:e.x,y:e.y,v:9})
  useStop(g);assert(g.life.incident)
  p.v=0
  assert(lifeHint(g).includes('Y '))
  const before=g.coins
  useStop(g)
  assert(!g.life.incident&&!e.car.parked&&!e.van?.parked)
  if(e.kind===2){
   const target=g.life.job.points[0]
   p.x=target.x;p.y=target.y;lifeStep(g)
  }
  lifeStep(g)
  assert.equal(g.coins-before,[15,25,65][e.kind])
 }
}
assert.equal(kinds.size,3)
assert.equal(services.size,3)
console.log(total,'encounters across 32 worlds, all services, artwork, lane release and payouts passed')
