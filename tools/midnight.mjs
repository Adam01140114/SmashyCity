import assert from 'node:assert/strict'
import {World} from '../city/world.js'
import {ground} from '../city/terrain.js'
import {toggleSeries,course,raceStep,paceCar} from '../city/midnight.js'
// A BUDGET OF ITS OWN (tools/deadline.mjs). 12.2 s measured on 2026-12-25 at load 5-6, and 2.7 s on
// the tree of 2026-12-23 - yet a copy of this check was found alive at 22 HOURS on 2026-12-24. No
// contention stretches twelve seconds to twenty-two hours. A setTimeout cannot stop the sweep below
// (the event loop never turns inside it), so budget() runs this check on a worker thread and keeps
// the clock on the empty main thread; clock.at() only tells that thread how far it has got.
import {budget} from './deadline.mjs'
const clock=await budget('midnight',300,'64 worlds of both Midnight Series courses')
for(let seed=1;seed<=64;seed++){
 clock.at('world '+seed+' of 64')
 const w=new World(seed)
 w.stream(-48,124,4)
 const original={name:'Day'},a={hp:100,v:14,p:{cls:'car'}}
 const g={seed,players:[{car:a}],t:1,race:original,coins:0,emit(){},award(){}}
 toggleSeries(g)
 for(let stage=0;stage<2;stage++){
  const r=g.race
  assert.deepEqual(r,course(seed,stage))
  const cross=([x,y])=>{Object.assign(a,{x,y});raceStep(g)}
  cross(r.gates[0]);g.t+=r.limit+1;raceStep(g)
  assert.equal(r.index,0)
  cross(r.gates[0])
  for(let i=1;i<r.gates.length;i++){
   const [x,y]=r.gates[i-1],[u,v]=r.gates[i]
   for(let j=0;j<=32;j++){
    const px=x+(u-x)*j/32,py=y+(v-y)*j/32
    assert(['road','bridge'].includes(w.surface(px,py)))
    const z=ground(seed,px,py)
    for(const o of w.near(px,py,2)){
     if(!o.block||Math.abs(px-o.x)>o.w/2+1||Math.abs(py-o.y)>o.l/2+1)continue
     assert((o.g??z)+(o.z0||0)>z+1.5,JSON.stringify([seed,stage,i,px,py,o]))
    }
   }
   g.t+=2
   const p=paceCar(r,g.t)
   assert(Number.isFinite(p.x+p.y+p.a))
   cross(r.gates[i])
  }
  assert.equal(g.coins,stage?140:40)
 }
 assert(g.race.done)
 raceStep(g);assert.equal(g.coins,140)
 toggleSeries(g);assert.equal(g.race,original)
}
console.log('Passed 64 worlds: both courses, clearance, ghost, retries, rewards and exit')
