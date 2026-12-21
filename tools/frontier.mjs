import assert from 'node:assert/strict'
import {start,end,line,branch,block,surface,route,life} from '../city/frontier.js'
import {ground} from '../city/terrain.js'
import {startTour,tourStep} from '../city/tours.js'
import {car} from '../city/physics.js'
let max=[0],off=[0],conflicts={},flood=0
for(let seed=1;seed<=24;seed++){
 const cars=[]
 for(let j=66;j<114;j++)for(let i=-6;i<6;i++){
  const b=block(seed,i,j)
  for(const o of b.items){
   if(o.type==='vehicle')cars.push(o)
   if(!o.block)continue
   for(let v=o.y-o.l/2;v<=o.y+o.l/2;v+=.5){
    const gap=fn=>Math.abs(o.x-fn(seed,v))-o.w/2
    if(gap(line)<6.58||gap(branch)<4.35)conflicts[o.type]=(conflicts[o.type]||0)+1
   }
  }
 }
 assert.equal(cars.length,2)
 for(const fn of [line,branch]){
  let prev
  for(let y=start;y<=end;y+=2){
   const x=fn(seed,y),h=ground(seed,x,y)
   if(surface(seed,x,y)==='water')flood++
   const grade=Math.abs(h-prev)/2
   if(fn===line&&grade>max[0])max=[grade,seed,x,y]
   if(fn===branch&&grade>off[0])off=[grade,seed,x,y]
   prev=h
  }
 }
 const a=car(1,'player','pickup',0,0),g={seed,players:[{car:a}],emit(){},award(){},healed(){},coins:0}
 assert(startTour(g,'frontier'))
 for(const p of route(seed)){a.x=p.x;a.y=p.y;tourStep(g)}
 assert(!g.tour&&g.coins===425)
}
console.log({max,off,conflicts,flood})
assert.deepEqual(conflicts,{})
assert.equal(flood,0)
assert(max[0]<.22&&off[0]<.3)
const seed=413,a=car(1,'player','pickup',0,0),g={seed,players:[{car:a}],emit(){},award(){},healed(){},coins:0}
startTour(g,'frontier')
for(const p of route(seed)){
 a.y=p.y;a.x=branch(seed,a.y)
 tourStep(g)
}
assert(!g.tour&&g.coins===425)
const y=3814,x=line(seed,y),b=block(seed,Math.floor(x/48),Math.floor(y/48))
const batch={count:0,sky:{},box(...args){assert(args.every(Number.isFinite));this.count++}}
g.t=3;g.cars=[];life(batch,g,b,ground,0)
g.t+=.1;life(batch,g,b,ground,0)
const prev=b.herd.x
a.x=x;a.y=y-12;a.v=16;g.cars=[a];g.t+=.1
life(batch,g,b,ground,0)
assert(b.herd.x<prev-1&&batch.count>0)
