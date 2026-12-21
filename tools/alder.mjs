import assert from 'node:assert/strict'
import {line,block,surface} from '../city/scenic.js'
import {start,end,lane,center,bank} from '../city/alder.js'
import {ground} from '../city/terrain.js'
let peak=0,worst,blocked=[]
for(let seed=1;seed<=64;seed++){
 const X=y=>lane(seed,y,line(seed,y))
 const Y=center(seed)
 assert.equal(surface(seed,bank(seed,Y)-22,Y),'water')
 let prev=ground(seed,X(start),start)
 for(let y=start;y<=end;y++){
  const x=X(y),h=ground(seed,x,y)
  assert.equal(surface(seed,x,y),'road')
  if(Math.abs(h-prev)>peak){peak=Math.abs(h-prev);worst=[seed,x,y]}
  prev=h
 }
 const objects=[]
 for(let i=-5;i<2;i++)for(let j=25;j<=37;j++)objects.push(...block(seed,i,j).items)
 assert.equal(objects.filter(o=>o.type==='lodge').length,5)
 for(const o of objects.filter(o=>o.block&&o.y>start&&o.y<end)){
  for(let y=o.y-o.l/2;y<=o.y+o.l/2;y+=.5)
   if(Math.abs(X(y)-o.x)-o.w/2<4.5){blocked.push([seed,o.type,o.x,o.y]);break}
 }
}
console.log({peak,worst,blocked:blocked.slice(0,4)})
assert(!blocked.length&&peak<.32)

import {startTour,tourStep} from '../city/tours.js'
import {car} from '../city/physics.js'
for(const seed of [1,17,41,47,413,9321]){
 const a=car(4,'player','pickup',0,0),g={seed,players:[{car:a}],coins:0,emit(){},award(){},healed(){}}
 assert(startTour(g,'north'))
 for(const stop of g.tour.views){
  const y=stop.y,x=y>=start&&y<=end?lane(seed,y,line(seed,y)):stop.x
  Object.assign(a,{x,y,deck:stop.z?{pass:true}:null})
  tourStep(g)
  if(y===1536)assert.equal(stop.name,'Alder Lake')
 }
 assert.equal(g.tour,null)
 assert.equal(g.coins,250)
}
