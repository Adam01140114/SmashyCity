import assert from 'node:assert/strict'
import {bend,valleyRoute} from '../city/earth.js'
import {generate,World} from '../city/world.js'
import {ground} from '../city/terrain.js'
const layouts=new Set()
let grade=0
for(let seed=1;seed<=64;seed++){
 const w=new World(seed)
 w.stream(648,0,5)
 layouts.add(bend(seed,602))
 for(const {x,y} of valleyRoute(seed))assert.equal(w.surface(x,y),'road')
 let last
 for(let x=432;x<=864;x++){
  const y=bend(seed,x),z=ground(seed,x,y)
  assert.ok(Number.isFinite(z))
  if(last!=null)grade=Math.max(grade,Math.abs(z-last))
  last=z
  for(const o of w.near(x,y,6))if(o.block)assert.ok(Math.hypot(o.x-x,o.y-y)>5,seed+' '+o.id)
 }
 assert.deepEqual(generate(seed,12,0),w.at(600,12))
}
console.log(layouts.size,grade)
assert.ok(layouts.size>30&&grade<.35)
import {startTour,tourStep} from '../city/tours.js'
const car={p:{cls:'car'}},g={seed:413,players:[{car}],coins:0,emit(){},award(){}}
assert.ok(startTour(g,'valley'))
for(const stop of valleyRoute(413)){
 Object.assign(car,stop)
 tourStep(g)
}
assert.equal(g.tour,null)
assert.equal(g.coins,50)
