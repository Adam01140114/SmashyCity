import assert from 'node:assert/strict'
import {generate} from '../city/world.js'
import {ridgeI,alpineRoute,trailX} from '../city/outdoors.js'
import {massif} from '../city/mountain.js'
import {ground} from '../city/terrain.js'
import {startTour,tourStep} from '../city/tours.js'
let maxGrade=0,clearance=Infinity
for(let seed=1;seed<=32;seed++){
 const i=ridgeI(seed),M=massif(seed,i,6),blocks=[]
 assert(generate(seed,0,0).items.some(o=>o.type==='ramp'&&o.y===24))
 for(let u=i;u<i+3;u++)for(let j=3;j<=8;j++){
  const b=generate(seed,u,j)
  if(b.trail==='fern')for(const o of b.items)if(o.block)assert(Math.abs(o.x-b.x-trailX(j,o.y-b.y))>=6)
  if(b.mtn)blocks.push(...b.items.filter(o=>o.block))
 }
 const g={seed,players:[{car:{}}],coins:0,emit(){},award(){}}
 assert(startTour(g,'alpine'))
 for(const v of alpineRoute(seed)){
  assert.equal(g.tour.views[g.tour.i].id,v.id)
  Object.assign(g.players[0].car,v);tourStep(g)
 }
 assert.equal(g.coins,50);assert.equal(g.tour,null)
 let last
 for(const [x,y] of M.pts){
  const h=ground(seed,x,y)
  if(last)maxGrade=Math.max(maxGrade,Math.abs(h-last.h)/(Math.hypot(x-last.x,y-last.y)||1))
  for(const o of blocks)clearance=Math.min(clearance,Math.hypot(Math.max(0,Math.abs(o.x-x)-o.w/2),Math.max(0,Math.abs(o.y-y)-o.l/2)))
  last={x,y,h}
 }
}
console.log({maxGrade,clearance})
assert(maxGrade<.22)
assert(clearance>3)
