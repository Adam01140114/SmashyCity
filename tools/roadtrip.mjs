import assert from 'node:assert/strict'
import {World} from '../city/world.js'
import {crossing,itinerary,tripLine} from '../city/roadtrip.js'
import {startTour,tourStep} from '../city/tours.js'
import {deckFloor} from '../city/roads.js'
import {ground} from '../city/terrain.js'
const layouts=new Set()
for(let seed=1;seed<=32;seed++){
 const w=new World(seed),a={p:{cls:'car'},hp:30},g={seed,world:w,players:[{car:a}],coins:0,healed(){},emit(){},award(){}}
 const route=itinerary(seed)
 assert(startTour(g,'trip'));assert.deepEqual(g.tour.views,route)
 layouts.add(JSON.stringify(crossing(seed,24,true)))
 for(const v of route){
  w.stream(v.x,v.y,1)
  Object.assign(a,{x:v.x,y:v.y,deck:null})
  assert.equal(g.tour.views[g.tour.i].name,v.name)
  if(v.deck){
   tourStep(g);assert.equal(g.tour.views[g.tour.i].name,v.name)
   a.deck={sound:true}
   if(v.either)a.y=crossing(seed,v.x,true).y
  }else assert.notEqual(w.surface(a.x,a.y),'water',seed+' '+v.name)
  tripLine(seed,g.tour,a)
  tourStep(g)
 }
 assert.equal(g.tour,null);assert.equal(g.coins,180);assert.equal(a.hp,100)
 for(const dir of [-1,1])for(const low of [false,true]){
  let z=0
  for(let n=0;n<=808;n++){
   const x=24+dir*(n-404),d=Math.abs(x-24)
   const p=crossing(seed,x,low),main=crossing(seed,x)
   const y=main.y+(p.y-main.y)*Math.max(0,Math.min(1,(304-d)/40))
   if(n%48===0)w.stream(x,y,2)
   const G=ground(seed,x,y),near=w.near(x,y,2)
   const [f,deck]=deckFloor(near,{x,y,z},G)
   assert(deck?.sound,JSON.stringify({seed,x,y,z,G,low,dir}))
   assert(Math.abs(f-z)<.25)
   if(d<220)assert.equal(deck.low,low)
   for(const o of near)if(o.block&&o.sound)assert(Math.abs(o.x-x)>o.w/2+1.2||Math.abs(o.y-y)>o.l/2+1.2,JSON.stringify({seed,x,y,o}))
   z=f
  }
 }
}
console.log('32 cities, '+layouts.size+' branch layouts, both directions, checkpoint order, boat exclusion and payouts passed')
