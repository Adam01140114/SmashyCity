import assert from 'node:assert/strict'
import {north,line,surface,stops,life} from '../city/scenic.js'
import {generate,World} from '../city/world.js'
import {ground} from '../city/terrain.js'
import {startTour,tourStep} from '../city/tours.js'
import {Traffic} from '../city/traffic.js'
import {car} from '../city/physics.js'
const layouts=new Set()
let grade=0
for(let seed=1;seed<=100;seed++){
 const chunks=[]
 for(let j=18;j<42;j++)for(let i=-2;i<=1;i++){
  assert(north(i,j))
  const b=generate(seed,i,j)
  assert(b.north)
  chunks.push(b)
  if(seed===1)life({sky:{reduce:false},count:0,box(...v){assert(v.every(Number.isFinite))},person(){}},{seed,t:14},b,ground,35)
 }
 const items=chunks.flatMap(b=>b.items)
 for(const type of ['northShop','beaconHouse','millWheel','viewer'])assert(items.some(o=>o.type===type))
 for(const o of items.filter(o=>o.block)){
  for(let v=-o.l/2-2;v<=o.l/2+2;v++){
   const gap=Math.abs(o.x-line(seed,o.y+v))-o.w/2
   assert(gap>5.5,[seed,o.type,o.x,o.y,gap].join())
  }
 }
 layouts.add(Math.round(line(seed,1344)*100))
 let prev
 for(let y=864;y<=2016;y++){
  const x=line(seed,y),z=ground(seed,x,y)
  if(prev!=null)grade=Math.max(grade,Math.abs(z-prev))
  prev=z
  assert.equal(surface(seed,x,y),'road')
  if(y%3===0&&y<2016){
   const b=chunks.find(b=>x>=b.x&&x<b.x+48&&y>=b.y&&y<b.y+48)
   assert(b.over.lines.some(l=>l.pts.some(([u,v])=>Math.abs(u+b.x-x)<.001&&v+b.y===y)))
  }
 }
 const a=car(1000,'player','sport',0,0),g={seed,players:[{car:a}],coins:0,emit(){},award(){},healed(){}}
 assert(startTour(g,'north'))
 assert.equal(g.tour.views.length,22)
 for(const stop of g.tour.views){
  Object.assign(a,{x:stop.x,y:stop.y,deck:stop.z?{pass:true}:null})
  tourStep(g)
 }
 assert.equal(g.coins,250);assert.equal(g.tour,null)
 assert.equal(stops(seed).length,12)
}
assert(grade<.31&&layouts.size>50)
const world=new World(413),ai=Object.assign(Object.create(Traffic.prototype),{g:{world,seed:413}})
for(const dir of [1,-1])for(let y=880;y<=1990;y+=8){
 const a={x:line(413,y)+dir*2.7,y,a:dir===1?0:Math.PI,preferred:15}
 const goal=ai.civil(a)
 assert.equal(world.surface(goal.x,goal.y),'road')
 assert.equal(goal.y,y+dir*8)
}
console.log({seeds:100,variants:layouts.size,grade})
