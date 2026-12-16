import assert from 'node:assert/strict'
import {offset,lake,stops} from '../city/wilds.js'
import {spine,surface,block} from '../city/divide.js'
import {ground} from '../city/terrain.js'
import {startTour,tourStep} from '../city/tours.js'

let steepest=0
for(let seed=1;seed<=64;seed++){
 const Y=x=>spine(seed,x)+offset(seed,x)
 let last
 for(let x=910;x<=2490;x++){
  const y=Y(x),h=ground(seed,x,y)
  assert(['road','gravel'].includes(surface(seed,x,y)))
  if(last!=null)steepest=Math.max(steepest,Math.abs(h-last)/Math.hypot(1,y-Y(x-1)))
  last=h
 }
 const c=lake(seed,spine)
 assert.equal(surface(seed,c.x,c.y),'water')
 const ids=new Set(),seen={}
 for(let i=18;i<54;i++)for(let j=-3;j<5;j++){
  const b=block(seed,i,j)
  for(const o of b.items){
   assert(!ids.has(o.id));ids.add(o.id)
   seen[o.type]=(seen[o.type]||0)+1
   if(o.block)for(let u=o.x-o.w/2;u<=o.x+o.w/2;u+=.5)
    assert(Math.abs(Y(u)-o.y)>o.l/2+4.3,seed+' '+o.type+' '+u)
  }
 }
 for(const k of ['ridgeCafe','headframe','beacon'])assert.equal(seen[k],1)
 assert.equal(seen.trailCache,2)
 assert.equal(stops(seed,spine).length,20)
}
assert(steepest<.36)
const car={hp:35,p:{cls:'car'}},g={seed:413,players:[{car}],coins:0,cards:new Set(),emit(){},award(){},healed(){}}
assert(startTour(g,'wild'))
const route=g.tour.views
assert.equal(route.length,28)
for(const stop of route){
 car.x=stop.x;car.y=stop.y;tourStep(g)
}
assert.equal(g.tour,null)
assert.equal(car.hp,100)
assert.equal(g.coins,220)
console.log('64 worlds, 28 checkpoints, repairs and payout passed. Maximum sampled trail grade',steepest)
