import assert from 'node:assert/strict'
import {start,end,line,bypass,surface,block} from '../city/mesa.js'
import {startTour,tourStep} from '../city/tours.js'
import {TERRAIN,ground} from '../city/terrain.js'
import {car,garage} from '../city/physics.js'
import {World} from '../city/world.js'
import {streetModel,Traffic} from '../city/traffic.js'
const pool=new Set(Array.from({length:10000},(_,i)=>streetModel(i/10000)))
let grade=0,peak,assets=0
for(let seed=1;seed<=24;seed++){
 const world=new World(seed),a=car(1,'player','sport',0,0),g={seed,world,players:[{car:a}],coins:0,emit(){},award(){},healed(){}}
 assert(startTour(g,'starfall'))
 for(const stop of g.tour.views){
  Object.assign(a,{x:stop.x,y:stop.y,deck:stop.z?{pass:true}:null})
  tourStep(g)
 }
 assert(!g.tour&&g.coins===350)
 const found=new Set()
 for(let j=42;j<66;j++)for(let i=-6;i<6;i++){
  for(const o of block(seed,i,j).items){
   if(o.type==='vehicle'){assert(pool.has(o.model)&&garage.includes(o.model));found.add(o.model)}
   if(!o.block)continue
   for(let y=o.y-o.l/2;y<=o.y+o.l/2;y++)
    // (a road's half width comes off city/terrain.js, so a widening turns this red - see tools/mesa.mjs)
    for(const f of [line,bypass])assert(Math.abs(f(seed,y)-o.x)>o.w/2+TERRAIN.roadEdge,JSON.stringify([seed,o]))
   assets++
  }
 }
 assert.equal(found.size,4)
 for(const f of [line,bypass]){
  let prev
  for(let y=start;y<end;y+=2){
   const x=f(seed,y),h=ground(seed,x,y)
   assert.equal(surface(seed,x,y),'road')
   if(prev!=null&&Math.abs(h-prev)/2>grade){grade=Math.abs(h-prev)/2;peak=[seed,y]}
   prev=h
  }
 }
}
console.log({grade,peak,assets})
assert(grade<.34)
import {rng} from '../city/physics.js'
const seed=413,world=new World(seed),p=car(1,'player','sport',0,0)
const g={seed,world,p,bodies:[p],cars:[p],level:1,t:4,players:[{car:p}],night:0}
const traffic=Object.assign(Object.create(Traffic.prototype),{g,r:rng(seed),id:10,failed:0,approved:0})
let blocked=0
g.inView=()=>{blocked++;return true}
assert(!traffic.spawn('patrol'))
assert(blocked>0)
g.inView=(x,y)=>y>0
for(let i=0;i<12;i++){
 const a=traffic.spawn('patrol')
 if(a)assert(a.y<=0)
}
assert(traffic.cops.length>=2)
const span={type:'span',ax:'y',x:0,y:120,w:16,l:48,a0:50,a1:50}
g.world={seed,chunks:new Map([[1,{items:[span]}]])}
p.deck=span;p.floor=10
let elevated=0
g.inView=(x,y,z)=>{assert(z>0);elevated++;return true}
assert(!traffic.spawn('patrol'))
assert(elevated>0)
g.inView=()=>false
assert(traffic.spawn('patrol').deck===span)
